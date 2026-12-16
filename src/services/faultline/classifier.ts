import type {
  ClassificationResult,
  ConfidenceCounts,
  FaultLineClassification,
  OptionCounts,
  OptionId,
  SubmissionRecord,
} from "@/types/domain";

const OPTION_IDS: readonly OptionId[] = ["A", "B", "C", "D"];

const RECOMMENDED_ACTIVITIES: Record<FaultLineClassification, string> = {
  insufficient_evidence:
    "Gather at least 3 squad submissions before drawing a group conclusion. Ask teammates to submit independently.",
  shared_blind_spot:
    "Run a Bloom source-grounded explanation on the dominant misconception, approve a shared Resolution Note, then test with a Twin Question.",
  solid:
    "Group understanding is solid and confident. Move to the next unassessed or weak topic on your syllabus.",
  fragile:
    "Everyone answered correctly, but at least one member had low confidence. Briefly walk through the source reasoning so everyone feels certain.",
  split_understanding:
    "Understanding is fragmented across multiple options with low collective certainty. Review the primary PDF source passage together with Bloom before re-testing.",
  knowledge_gap:
    "At least one teammate understands this with Medium/High confidence while others missed it. Pair up for a quick peer explanation and then run the Twin Question.",
};

/**
 * Pure deterministic FaultLine classifier.
 *
 * Evaluation order (strictly enforced):
 * 1. Insufficient Evidence: fewer than 3 valid submissions.
 * 2. Shared Blind Spot: >= 2 members AND >= 50% of responders select the same incorrect option,
 *    with >= 2 high-confidence selections on that incorrect option.
 * 3. Solid: all answers correct and none are Low confidence.
 * 4. Fragile: all answers correct, at least one Low confidence.
 * 5. Split Understanding: responses cover >= 3 distinct options, OR there is no reliable
 *    correct, Medium/High-confidence understanding.
 * 6. Knowledge Gap: mixed results with at least one correct, Medium/High-confidence member.
 */
export function classifyFaultLineRound(
  submissions: readonly SubmissionRecord[],
  correctOptionId: OptionId
): ClassificationResult {
  const optionCounts: OptionCounts = { A: 0, B: 0, C: 0, D: 0 };
  const confidenceCounts: ConfidenceCounts = { low: 0, medium: 0, high: 0 };
  const fragileSubmissionUserIds: string[] = [];

  for (const sub of submissions) {
    if (OPTION_IDS.includes(sub.selectedOptionId)) {
      optionCounts[sub.selectedOptionId] += 1;
    }
    confidenceCounts[sub.confidence] += 1;

    // Individual fragile flag: answered with low confidence (or guessed right with low confidence)
    if (sub.confidence === "low") {
      fragileSubmissionUserIds.push(sub.userId);
    }
  }

  const validSubmissionCount = submissions.length;
  const correctCount = submissions.filter(
    (s) => s.selectedOptionId === correctOptionId
  ).length;
  const accuracy =
    validSubmissionCount > 0 ? correctCount / validSubmissionCount : 0;

  const distinctOptionCount = OPTION_IDS.filter(
    (opt) => optionCounts[opt] > 0
  ).length;

  // Check dominant incorrect option for Shared Blind Spot
  let dominantMisconceptionOption: OptionId | null = null;
  let maxWrongCount = 0;

  for (const opt of OPTION_IDS) {
    if (opt === correctOptionId) continue;
    const count = optionCounts[opt];
    if (count > maxWrongCount) {
      maxWrongCount = count;
      dominantMisconceptionOption = count > 0 ? opt : null;
    }
  }

  let sharedBlindSpotOption: OptionId | null = null;
  for (const opt of OPTION_IDS) {
    if (opt === correctOptionId) continue;
    const wrongSubs = submissions.filter((s) => s.selectedOptionId === opt);
    const highConfWrongCount = wrongSubs.filter(
      (s) => s.confidence === "high"
    ).length;

    if (
      wrongSubs.length >= 2 &&
      validSubmissionCount > 0 &&
      wrongSubs.length / validSubmissionCount >= 0.5 &&
      highConfWrongCount >= 2
    ) {
      sharedBlindSpotOption = opt;
      break;
    }
  }

  const hasReliableCorrectConfidentMember = submissions.some(
    (s) =>
      s.selectedOptionId === correctOptionId &&
      (s.confidence === "medium" || s.confidence === "high")
  );

  let classification: FaultLineClassification;

  // 1. Insufficient Evidence
  if (validSubmissionCount < 3) {
    classification = "insufficient_evidence";
  }
  // 2. Shared Blind Spot
  else if (sharedBlindSpotOption !== null) {
    classification = "shared_blind_spot";
    dominantMisconceptionOption = sharedBlindSpotOption;
  }
  // 3 & 4. All correct -> Solid vs Fragile
  else if (correctCount === validSubmissionCount) {
    classification = confidenceCounts.low === 0 ? "solid" : "fragile";
  }
  // 5. Split Understanding: >= 3 options covered OR no reliable correct confident understanding
  else if (distinctOptionCount >= 3 || !hasReliableCorrectConfidentMember) {
    classification = "split_understanding";
  }
  // 6. Knowledge Gap: mixed results (<= 2 options) with >= 1 correct Medium/High member
  else {
    classification = "knowledge_gap";
  }

  return {
    classification,
    validSubmissionCount,
    correctCount,
    accuracy,
    optionCounts,
    confidenceCounts,
    distinctOptionCount,
    dominantMisconceptionOption:
      classification === "solid" || classification === "fragile"
        ? null
        : dominantMisconceptionOption,
    individualFragileCount: fragileSubmissionUserIds.length,
    fragileSubmissionUserIds,
    recommendedActivity: RECOMMENDED_ACTIVITIES[classification],
  };
}
