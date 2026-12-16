import { getAdminDb } from "@/lib/firebase/admin";
import { runKnowledgeResearch } from "@/ai/workflows/knowledge/research";
import { runLearningCoach } from "@/ai/workflows/learning-coach/coach";
import { generateQuestionPairFromSources } from "@/ai/workflows/assessment/generator";
import { verifyGeneratedQuestion } from "@/ai/workflows/verification/verifier";
import { isStageRevealed } from "@/services/faultline/state-machine";
import { recordStudyActivity } from "@/services/squads/squad-service";
import type { RoundState } from "@/types/domain";

export type BloomIntent =
  | "research"
  | "explain_misconception"
  | "propose_resolution"
  | "recommend_topic";

export function routeBloomIntent(
  prompt: string,
  requestedOperation?: string
): BloomIntent {
  if (
    requestedOperation === "research" ||
    requestedOperation === "explain_misconception" ||
    requestedOperation === "propose_resolution" ||
    requestedOperation === "recommend_topic"
  ) {
    return requestedOperation;
  }

  const lower = prompt.toLowerCase();
  if (
    lower.includes("resolution") ||
    lower.includes("note") ||
    lower.includes("draft")
  ) {
    return "propose_resolution";
  }
  if (
    lower.includes("recommend") ||
    lower.includes("next topic") ||
    lower.includes("study next") ||
    lower.includes("what should we")
  ) {
    return "recommend_topic";
  }
  if (
    lower.includes("misconception") ||
    lower.includes("faultline") ||
    lower.includes("why did") ||
    lower.includes("wrong")
  ) {
    return "explain_misconception";
  }
  return "research";
}

/**
 * Bloom Central Supervisor / Orchestrator.
 * Enforces deterministic intent routing, strict open-round key privacy,
 * and proposal-only shared state mutations.
 */
export async function orchestrateBloomRequest(params: {
  squadId: string;
  squadName: string;
  subject: string;
  userId: string;
  prompt: string;
  topicId?: string | null;
  roundId?: string | null;
  operation?: string;
}) {
  const db = getAdminDb();
  const intent = routeBloomIntent(params.prompt, params.operation);

  const topicsSnap = await db
    .collection("topics")
    .where("squad_id", "==", params.squadId)
    .get();

  const topics = topicsSnap.docs
    .map((d) => ({
      id: d.id,
      title: d.data().title as string,
      description: (d.data().description as string) ?? "",
      status: (d.data().status as string) ?? "unassessed",
      sort_order: (d.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const selectedTopic = topics.find((t) => t.id === params.topicId) ?? null;

  let faultLineSummary: string | null = null;
  if (params.roundId) {
    const roundSnap = await db
      .collection("quiz_rounds")
      .doc(params.roundId)
      .get();
    const round = roundSnap.data();

    if (roundSnap.exists && round && round.squad_id === params.squadId) {
      const state = round.state as RoundState;
      if (!isStageRevealed(state, "original")) {
        faultLineSummary =
          "An assessment round is currently OPEN/LOCKED. Protected answer keys and student responses are hidden until server reveal.";
      } else {
        const aggSnap = await db
          .collection("round_aggregates")
          .doc(`${roundSnap.id}_original`)
          .get();
        const agg = aggSnap.data();
        if (aggSnap.exists && agg) {
          faultLineSummary = `Revealed Round Classification: ${String(agg.classification)} (${String(agg.valid_submission_count)} submissions). Dominant misconception option: ${String(agg.dominant_misconception_option ?? "None")}. Recommended activity: ${String(agg.recommended_activity)}`;
        }
      }
    }
  }

  const now = new Date().toISOString();

  if (intent === "recommend_topic") {
    const weakTopics = topics.filter((t) => t.status === "weak");
    const fragileTopics = topics.filter((t) => t.status === "fragile");
    const unassessedTopics = topics.filter(
      (t) => t.status === "unassessed" || t.status === "insufficient_evidence"
    );

    const priorityTopic =
      weakTopics[0] ??
      fragileTopics[0] ??
      unassessedTopics[0] ??
      topics[0] ??
      null;

    const recommendationText = priorityTopic
      ? `Based on your squad's FaultLine heatmap, prioritize "${priorityTopic.title}" (current status: ${priorityTopic.status.replaceAll("_", " ")}). Weak topics: ${weakTopics.length}, Fragile: ${fragileTopics.length}, Unassessed/Insufficient: ${unassessedTopics.length}.`
      : "No syllabus topics exist yet. Add or extract syllabus topics first so Bloom can prioritize your study plan.";

    let proposalId: string | null = null;
    if (priorityTopic) {
      const propRef = db.collection("action_proposals").doc();
      await propRef.set({
        id: propRef.id,
        squad_id: params.squadId,
        topic_id: priorityTopic.id,
        created_by: params.userId,
        action_type: "recommend_next_topic",
        summary: `Prioritize "${priorityTopic.title}" (${priorityTopic.status.replaceAll("_", " ")})`,
        proposal_data: {
          topicId: priorityTopic.id,
          topicTitle: priorityTopic.title,
          currentStatus: priorityTopic.status,
          rationale: recommendationText,
        },
        approval_status: "pending",
        approved_by: null,
        resolved_at: null,
        created_at: now,
      });
      proposalId = propRef.id;
    }

    const intRef = db.collection("bloom_interactions").doc();
    const interaction = {
      id: intRef.id,
      squad_id: params.squadId,
      user_id: params.userId,
      topic_id: priorityTopic?.id ?? params.topicId ?? null,
      prompt: params.prompt,
      intent,
      response_text: recommendationText,
      sources: [],
      proposal_id: proposalId,
      created_at: now,
    };
    await intRef.set(interaction);

    return {
      intent,
      answer: recommendationText,
      sufficientSources: true,
      sources: [],
      recommendedNextStep: priorityTopic
        ? `Start an assessment or upload notes for ${priorityTopic.title}.`
        : "Add syllabus topics in the Topics tab.",
      proposalId,
      interaction,
    };
  }

  const queryText = [selectedTopic?.title ?? "", params.prompt]
    .filter(Boolean)
    .join(" ");

  const research = await runKnowledgeResearch({
    squadId: params.squadId,
    topicId: selectedTopic?.id ?? params.topicId,
    query: queryText,
    limit: 6,
  });

  if (!research.hasEvidence) {
    const noSourceMessage =
      "Available uploaded study sources are insufficient to answer this grounded in your squad's PDFs. Please upload text-based lecture notes or textbook chapters in the Materials tab first.";

    const intRef = db.collection("bloom_interactions").doc();
    const interaction = {
      id: intRef.id,
      squad_id: params.squadId,
      user_id: params.userId,
      topic_id: selectedTopic?.id ?? params.topicId ?? null,
      prompt: params.prompt,
      intent,
      response_text: noSourceMessage,
      sources: [],
      proposal_id: null,
      created_at: now,
    };
    await intRef.set(interaction);

    return {
      intent,
      answer: noSourceMessage,
      sufficientSources: false,
      sources: [],
      recommendedNextStep:
        "Upload a text-based PDF in the Materials tab and tag it to this topic.",
      proposalId: null,
      interaction,
    };
  }

  const topicSummaryText = selectedTopic
    ? `${selectedTopic.title} (status: ${selectedTopic.status}) — ${selectedTopic.description}`
    : topics
        .slice(0, 6)
        .map((t) => `${t.title} [${t.status}]`)
        .join("; ") || "General squad study";

  const coachResult = await runLearningCoach({
    squadName: params.squadName,
    subject: params.subject,
    userPrompt: params.prompt,
    topicContext: topicSummaryText,
    faultLineSummary,
    chunks: research.chunks,
    wantsResolutionNote:
      intent === "propose_resolution" || intent === "explain_misconception",
  });

  const chunkByKey = new Map(
    research.chunks.map((c) => [`${c.documentId}:${c.pageNumber}`, c])
  );
  const resolvedSources =
    coachResult.citedSources.length > 0
      ? coachResult.citedSources.map((cit) => {
          const chunk = chunkByKey.get(`${cit.documentId}:${cit.pageNumber}`);
          return {
            documentId: cit.documentId,
            fileName: chunk?.fileName ?? "Study Material",
            pageNumber: cit.pageNumber,
            chunkId: chunk?.id ?? "",
            excerpt: cit.quote,
          };
        })
      : research.sourceReferences.slice(0, 3);

  let proposalId: string | null = null;
  if (coachResult.proposedResolutionNote && (selectedTopic || topics[0])) {
    const targetTopicId = selectedTopic?.id ?? topics[0]!.id;
    const propRef = db.collection("action_proposals").doc();
    await propRef.set({
      id: propRef.id,
      squad_id: params.squadId,
      topic_id: targetTopicId,
      created_by: params.userId,
      action_type: "propose_resolution_note",
      summary: `Draft Resolution Note: ${coachResult.proposedResolutionNote.title}`,
      proposal_data: {
        topicId: targetTopicId,
        roundId: params.roundId ?? null,
        title: coachResult.proposedResolutionNote.title,
        content: coachResult.proposedResolutionNote.content,
        sourceReferences: resolvedSources,
      },
      approval_status: "pending",
      approved_by: null,
      resolved_at: null,
      created_at: now,
    });
    proposalId = propRef.id;
  } else if (coachResult.proposedRevisionTask) {
    const propRef = db.collection("action_proposals").doc();
    await propRef.set({
      id: propRef.id,
      squad_id: params.squadId,
      topic_id: selectedTopic?.id ?? null,
      created_by: params.userId,
      action_type: "propose_revision_task",
      summary: `Revision Task: ${coachResult.proposedRevisionTask.title}`,
      proposal_data: coachResult.proposedRevisionTask,
      approval_status: "pending",
      approved_by: null,
      resolved_at: null,
      created_at: now,
    });
    proposalId = propRef.id;
  }

  const intRef = db.collection("bloom_interactions").doc();
  const interaction = {
    id: intRef.id,
    squad_id: params.squadId,
    user_id: params.userId,
    topic_id: selectedTopic?.id ?? params.topicId ?? null,
    prompt: params.prompt,
    intent,
    response_text: coachResult.answer,
    sources: resolvedSources,
    proposal_id: proposalId,
    created_at: now,
  };
  await intRef.set(interaction);

  return {
    intent,
    answer: coachResult.answer,
    sufficientSources: coachResult.sufficientSources,
    sources: resolvedSources,
    recommendedNextStep: coachResult.recommendedNextStep,
    proposalId,
    interaction,
  };
}

export async function prepareVerifiedQuestionPair(params: {
  squadId: string;
  topicId: string;
  userId: string;
  difficulty: "easy" | "medium" | "hard";
}) {
  const db = getAdminDb();

  const topicSnap = await db.collection("topics").doc(params.topicId).get();
  const topic = topicSnap.data();

  if (!topicSnap.exists || !topic || topic.squad_id !== params.squadId) {
    throw new Error("Topic not found in this squad.");
  }

  const research = await runKnowledgeResearch({
    squadId: params.squadId,
    topicId: params.topicId,
    query: `${String(topic.title)} ${String(topic.description ?? "")}`,
    limit: 6,
  });

  if (!research.hasEvidence) {
    throw new Error(
      "No processed study material chunks found for this squad/topic. Upload a text-based PDF first or use the Manual Question fallback."
    );
  }

  const MAX_ATTEMPTS = 2;
  let lastFailureReason: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const pair = await generateQuestionPairFromSources({
      topicTitle: topic.title as string,
      topicDescription: (topic.description as string) ?? "",
      difficulty: params.difficulty,
      chunks: research.chunks,
      previousFailureReason: lastFailureReason,
    });

    const origVerify = await verifyGeneratedQuestion(
      pair.original,
      research.chunks
    );
    const twinVerify = await verifyGeneratedQuestion(
      pair.twin,
      research.chunks
    );

    if (origVerify.passed && twinVerify.passed) {
      const now = new Date().toISOString();
      const twinRef = db.collection("questions").doc();
      const origRef = db.collection("questions").doc();

      await twinRef.set({
        id: twinRef.id,
        squad_id: params.squadId,
        topic_id: params.topicId,
        question_text: pair.twin.questionText,
        options: pair.twin.options.map((o) => ({ id: o.id, text: o.text })),
        source_document_id: twinVerify.matchedChunk?.documentId ?? null,
        source_page: pair.twin.sourcePage,
        source_chunk_id: twinVerify.matchedChunk?.id ?? null,
        source_quote: pair.twin.sourceQuote,
        twin_question_id: null,
        is_twin: true,
        difficulty: params.difficulty,
        verification_status: "verified",
        created_by: params.userId,
        created_at: now,
      });

      const twinMisconceptions = Object.fromEntries(
        pair.twin.options.map((o) => [o.id, o.misconceptionTag])
      );

      await db
        .collection("question_keys")
        .doc(twinRef.id)
        .set({
          question_id: twinRef.id,
          correct_option_id: pair.twin.correctOptionId,
          explanation: pair.twin.explanation,
          misconception_metadata: twinMisconceptions,
          verifier_reasoning: twinVerify.verifierReasoning,
          created_at: now,
        });

      const origData = {
        id: origRef.id,
        squad_id: params.squadId,
        topic_id: params.topicId,
        question_text: pair.original.questionText,
        options: pair.original.options.map((o) => ({ id: o.id, text: o.text })),
        source_document_id: origVerify.matchedChunk?.documentId ?? null,
        source_page: pair.original.sourcePage,
        source_chunk_id: origVerify.matchedChunk?.id ?? null,
        source_quote: pair.original.sourceQuote,
        twin_question_id: twinRef.id,
        is_twin: false,
        difficulty: params.difficulty,
        verification_status: "verified",
        created_by: params.userId,
        created_at: now,
      };
      await origRef.set(origData);

      const origMisconceptions = Object.fromEntries(
        pair.original.options.map((o) => [o.id, o.misconceptionTag])
      );

      await db
        .collection("question_keys")
        .doc(origRef.id)
        .set({
          question_id: origRef.id,
          correct_option_id: pair.original.correctOptionId,
          explanation: pair.original.explanation,
          misconception_metadata: origMisconceptions,
          verifier_reasoning: origVerify.verifierReasoning,
          created_at: now,
        });

      await recordStudyActivity({
        squadId: params.squadId,
        userId: params.userId,
        activityType: "questions_prepared",
        summary: `Bloom prepared & verified a question pair for "${String(topic.title)}"`,
        metadata: { topicId: params.topicId, questionId: origRef.id },
      });

      return {
        verified: true,
        attempts: attempt,
        originalQuestion: origData,
        twinQuestionId: twinRef.id,
      };
    }

    lastFailureReason = [...origVerify.reasons, ...twinVerify.reasons].join(
      " | "
    );
  }

  return {
    verified: false,
    attempts: MAX_ATTEMPTS,
    failureReason:
      lastFailureReason ??
      "Verification did not pass within the retry budget.",
  };
}
