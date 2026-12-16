import type {
  EvidenceStrength,
  PeerEvidenceRecord,
  PeerExplainerSuggestion,
  TopicAssessmentEvidence,
  TopicStatus,
  TopicStatusSummary,
} from "@/types/domain";

export function toTopicEvidence(data: Record<string, unknown>): TopicAssessmentEvidence {
  return {
    roundId: data.round_id as string,
    questionId: data.question_id as string | undefined,
    validSubmissionCount: data.valid_submission_count as number | undefined,
    questionStage: data.question_stage as TopicAssessmentEvidence["questionStage"],
    classification: data.classification as TopicAssessmentEvidence["classification"],
    accuracy: Number(data.accuracy),
    createdAt: data.created_at as string,
  };
}

// Repeats, twins and legacy records without counts cannot establish broader coverage.
function evidenceForTopic(originals: readonly TopicAssessmentEvidence[]): EvidenceStrength {
  const supported = new Set<string>();
  const wellSupported = new Set<string>();
  for (const { questionId, validSubmissionCount = 0 } of originals) {
    if (!questionId) continue;
    if (validSubmissionCount >= 3) supported.add(questionId);
    if (validSubmissionCount >= 4) wellSupported.add(questionId);
  }
  if (wellSupported.size >= 3) return "strong";
  if (supported.size >= 2) return "moderate";
  return "limited";
}

/**
 * Deterministic multi-round topic status aggregation.
 *
 * Rules:
 * - No rounds assessed -> `unassessed`
 * - Fewer than 2 distinct rounds with sufficient evidence (>= 3 submissions, i.e., not `insufficient_evidence`),
 *   OR all rounds are `insufficient_evidence` -> `insufficient_evidence`
 * - Otherwise, evaluate across the most recent sufficient-evidence original rounds (or latest rounds):
 *   - `weak` if average accuracy < 0.65 OR latest classification is `shared_blind_spot` / `split_understanding` / `knowledge_gap` with accuracy < 0.75
 *   - `fragile` if average accuracy >= 0.75 and at least one recent round was `fragile` (or `knowledge_gap` with accuracy >= 0.75)
 *   - `solid` if >= 2 valid rounds, average accuracy >= 0.85, and latest valid round is `solid`
 *
 * Twin improvement is tracked strictly as a separate `postDiscussionImproved` flag
 * rather than inflating long-term mastery.
 */
export function aggregateTopicStatus(
  assessments: readonly TopicAssessmentEvidence[]
): TopicStatusSummary {
  if (assessments.length === 0) {
    return {
      status: "unassessed",
      evidenceStrength: "none",
      assessedRoundCount: 0,
      averageAccuracy: 0,
      postDiscussionImproved: false,
      reason: "No assessment rounds completed yet for this topic.",
    };
  }

  const sorted = [...assessments].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  // Separate baseline (original) evidence from twin post-discussion check
  const originalRounds = sorted.filter((a) => a.questionStage === "original");
  const twinRounds = sorted.filter((a) => a.questionStage === "twin");

  const validOriginals = originalRounds.filter(
    (a) => a.classification !== "insufficient_evidence"
  );

  const evidenceStrength = evidenceForTopic(validOriginals);

  // Check post-discussion improvement on twin rounds compared to paired original round
  let postDiscussionImproved = false;
  for (const twin of twinRounds) {
    if (twin.classification === "insufficient_evidence") continue;
    const pairedOriginal = originalRounds.find(
      (o) => o.roundId === twin.roundId
    );
    if (
      pairedOriginal &&
      pairedOriginal.classification !== "insufficient_evidence" &&
      (twin.accuracy > pairedOriginal.accuracy ||
        (twin.classification === "solid" &&
          pairedOriginal.classification !== "solid"))
    ) {
      postDiscussionImproved = true;
      break;
    }
  }

  if (validOriginals.length === 0) {
    return {
      status: "insufficient_evidence",
      evidenceStrength,
      assessedRoundCount: originalRounds.length,
      averageAccuracy: 0,
      postDiscussionImproved,
      reason:
        "Existing rounds had fewer than 3 submissions; collect more responses for reliable status.",
    };
  }

  const avgAccuracy =
    validOriginals.reduce((sum, r) => sum + r.accuracy, 0) /
    validOriginals.length;

  // A single question round cannot declare a topic Solid or Weak permanently—require >= 2 rounds for Solid
  if (validOriginals.length < 2) {
    const only = validOriginals[0]!;
    if (
      only.classification === "shared_blind_spot" ||
      only.classification === "split_understanding" ||
      only.accuracy < 0.5
    ) {
      return {
        status: "weak",
        evidenceStrength,
        assessedRoundCount: 1,
        averageAccuracy: avgAccuracy,
        postDiscussionImproved,
        reason:
          "First round revealed a significant misconception or accuracy below 50%. Assess a second question after review.",
      };
    }
    return {
      status: "insufficient_evidence",
      evidenceStrength,
      assessedRoundCount: 1,
      averageAccuracy: avgAccuracy,
      postDiscussionImproved,
      reason:
        "1 valid round completed. Assess at least 2 distinct questions to establish Solid or Fragile status.",
    };
  }

  const latest = validOriginals[validOriginals.length - 1]!;
  const recentWindow = validOriginals.slice(-3);
  const recentAvg =
    recentWindow.reduce((sum, r) => sum + r.accuracy, 0) / recentWindow.length;

  let status: TopicStatus;
  let reason: string;

  if (
    latest.classification === "shared_blind_spot" ||
    latest.classification === "split_understanding" ||
    recentAvg < 0.65
  ) {
    status = "weak";
    reason = `Recent accuracy is ${Math.round(recentAvg * 100)}% with unresolved misconceptions (${latest.classification.replaceAll("_", " ")}).`;
  } else if (
    recentAvg >= 0.85 &&
    latest.classification === "solid" &&
    !recentWindow.some((r) => r.classification === "shared_blind_spot")
  ) {
    status = "solid";
    reason = `Consistent accuracy (${Math.round(recentAvg * 100)}%) with confident understanding across ${validOriginals.length} rounds.`;
  } else {
    status = "fragile";
    reason = `Accuracy is ${Math.round(recentAvg * 100)}%, but confidence or consistency still fluctuates.`;
  }

  return {
    status,
    evidenceStrength,
    assessedRoundCount: validOriginals.length,
    averageAccuracy: avgAccuracy,
    postDiscussionImproved,
    reason,
  };
}

/**
 * Peer gap-matching without public rankings or weak-student labeling.
 *
 * Requirements:
 * - At least 4 revealed submissions for the topic
 * - Student opted in (`optIn === true`)
 * - Evidence across at least 2 distinct questions on this topic
 * - Correct answers with Medium or High confidence on at least 2 distinct questions
 */
export function findSuggestedPeerExplainers(
  topicTitle: string,
  records: readonly PeerEvidenceRecord[]
): PeerExplainerSuggestion[] {
  if (records.length < 4) return [];

  const byUser = new Map<
    string,
    {
      displayName: string;
      optIn: boolean;
      questionsSeen: Set<string>;
      confidentCorrectQuestions: Set<string>;
    }
  >();

  for (const rec of records) {
    if (!rec.optIn) continue;
    let entry = byUser.get(rec.userId);
    if (!entry) {
      entry = {
        displayName: rec.displayName,
        optIn: rec.optIn,
        questionsSeen: new Set(),
        confidentCorrectQuestions: new Set(),
      };
      byUser.set(rec.userId, entry);
    }
    entry.questionsSeen.add(rec.questionId);
    if (
      rec.isCorrect &&
      (rec.confidence === "medium" || rec.confidence === "high")
    ) {
      entry.confidentCorrectQuestions.add(rec.questionId);
    }
  }

  const suggestions: PeerExplainerSuggestion[] = [];
  for (const [userId, entry] of byUser.entries()) {
    if (
      entry.questionsSeen.size >= 2 &&
      entry.confidentCorrectQuestions.size >= 2
    ) {
      const correctCount = entry.confidentCorrectQuestions.size;
      const totalAssessed = entry.questionsSeen.size;
      suggestions.push({
        userId,
        displayName: entry.displayName,
        correctCount,
        totalAssessed,
        summary: `Suggested explainer: ${entry.displayName}. Correct with Medium/High confidence on ${correctCount} of ${totalAssessed} assessed ${topicTitle} questions.`,
      });
    }
  }

  return suggestions.sort((a, b) => b.correctCount - a.correctCount);
}
