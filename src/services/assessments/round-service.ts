import { getAdminDb } from "@/lib/firebase/admin";
import { classifyFaultLineRound } from "@/services/faultline/classifier";
import {
  canTransitionRoundState,
  isStageAcceptingSubmissions,
  isStageRevealed,
} from "@/services/faultline/state-machine";
import { aggregateTopicStatus } from "@/services/faultline/topic-status";
import { recordStudyActivity } from "@/services/squads/squad-service";
import type {
  ClientQuestion,
  ConfidenceLevel,
  FaultLineClassification,
  OptionId,
  QuestionOption,
  QuestionStage,
  RoundState,
  SubmissionRecord,
  VerificationStatus,
} from "@/types/domain";

export class RoundServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function toClientQuestion(
  id: string,
  data: Record<string, unknown>
): ClientQuestion {
  return {
    id,
    squad_id: data.squad_id as string,
    topic_id: data.topic_id as string,
    question_text: data.question_text as string,
    options: (data.options as QuestionOption[]) ?? [],
    source_document_id: (data.source_document_id as string | null) ?? null,
    source_page: (data.source_page as number | null) ?? null,
    source_chunk_id: (data.source_chunk_id as string | null) ?? null,
    source_quote: (data.source_quote as string | null) ?? null,
    twin_question_id: (data.twin_question_id as string | null) ?? null,
    is_twin: Boolean(data.is_twin),
    difficulty: (data.difficulty as "easy" | "medium" | "hard") ?? "medium",
    verification_status:
      (data.verification_status as VerificationStatus) ?? "manual",
    created_at: data.created_at as string,
  };
}

export async function startAssessmentRound(params: {
  squadId: string;
  topicId: string;
  questionId: string;
  userId: string;
}) {
  const db = getAdminDb();

  const questionSnap = await db
    .collection("questions")
    .doc(params.questionId)
    .get();
  const questionData = questionSnap.data();

  if (
    !questionSnap.exists ||
    !questionData ||
    questionData.squad_id !== params.squadId ||
    questionData.topic_id !== params.topicId
  ) {
    throw new RoundServiceError(
      "Question not found for this squad and topic.",
      404
    );
  }

  if (questionData.verification_status === "rejected") {
    throw new RoundServiceError(
      "Rejected questions cannot be used in assessments.",
      400
    );
  }

  const now = new Date().toISOString();
  const roundRef = db.collection("quiz_rounds").doc();
  const round = {
    id: roundRef.id,
    squad_id: params.squadId,
    topic_id: params.topicId,
    original_question_id: questionSnap.id,
    twin_question_id: (questionData.twin_question_id as string | null) ?? null,
    state: "open" as RoundState,
    created_by: params.userId,
    locked_at: null,
    revealed_at: null,
    created_at: now,
  };

  await roundRef.set(round);

  await recordStudyActivity({
    squadId: params.squadId,
    userId: params.userId,
    activityType: "round_started",
    summary: "Started a new FaultLine assessment round",
    metadata: { roundId: round.id, topicId: params.topicId },
  });

  return round;
}

export async function submitRoundAnswer(params: {
  roundId: string;
  squadId: string;
  userId: string;
  questionStage: QuestionStage;
  selectedOptionId: OptionId;
  confidence: ConfidenceLevel;
}) {
  const db = getAdminDb();
  const roundRef = db.collection("quiz_rounds").doc(params.roundId);
  const submissionRef = db
    .collection("submissions")
    .doc(`${params.roundId}_${params.questionStage}_${params.userId}`);

  const submissionData = {
    id: submissionRef.id,
    round_id: params.roundId,
    squad_id: params.squadId,
    user_id: params.userId,
    question_stage: params.questionStage,
    selected_option_id: params.selectedOptionId,
    confidence: params.confidence,
    submitted_at: new Date().toISOString(),
  };

  await db.runTransaction(async (tx) => {
    const roundSnap = await tx.get(roundRef);
    const round = roundSnap.data();
    if (!roundSnap.exists || !round || round.squad_id !== params.squadId) {
      throw new RoundServiceError("Assessment round not found.", 404);
    }

    const state = round.state as RoundState;
    if (!isStageAcceptingSubmissions(state, params.questionStage)) {
      throw new RoundServiceError(
        `Submissions are closed for stage "${params.questionStage}" (current state: ${state}).`,
        409
      );
    }

    const existingSub = await tx.get(submissionRef);
    if (existingSub.exists) {
      throw new RoundServiceError(
        "You have already submitted an answer for this stage.",
        409
      );
    }

    tx.create(submissionRef, submissionData);
  });

  return {
    id: submissionData.id,
    round_id: submissionData.round_id,
    question_stage: submissionData.question_stage,
    selected_option_id: submissionData.selected_option_id,
    confidence: submissionData.confidence,
    submitted_at: submissionData.submitted_at,
  };
}

export async function transitionRoundState(params: {
  roundId: string;
  squadId: string;
  userId: string;
  targetState: RoundState;
}) {
  const db = getAdminDb();
  const roundRef = db.collection("quiz_rounds").doc(params.roundId);

  const updatedRound = await db.runTransaction(async (tx) => {
    const roundSnap = await tx.get(roundRef);
    const round = roundSnap.data();

    if (!roundSnap.exists || !round || round.squad_id !== params.squadId) {
      throw new RoundServiceError("Assessment round not found.", 404);
    }

    const currentState = round.state as RoundState;
    if (!canTransitionRoundState(currentState, params.targetState)) {
      throw new RoundServiceError(
        `Invalid state transition from "${currentState}" to "${params.targetState}".`,
        409
      );
    }

    if (params.targetState === "twin_open" && !round.twin_question_id) {
      throw new RoundServiceError(
        "No twin question is attached to this round.",
        400
      );
    }

    const now = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      state: params.targetState,
    };
    if (
      params.targetState === "locked" ||
      params.targetState === "twin_locked"
    ) {
      updatePayload.locked_at = now;
    }
    if (
      params.targetState === "revealed" ||
      params.targetState === "twin_revealed"
    ) {
      updatePayload.revealed_at = now;
    }

    tx.update(roundRef, updatePayload);
    return { id: roundSnap.id, ...round, ...updatePayload } as Record<
      string,
      unknown
    >;
  });

  // On reveal, compute FaultLine deterministic classification and persist anonymous aggregate
  if (
    params.targetState === "revealed" ||
    params.targetState === "twin_revealed"
  ) {
    const stage: QuestionStage =
      params.targetState === "twin_revealed" ? "twin" : "original";
    const questionId =
      stage === "twin"
        ? (updatedRound.twin_question_id as string)
        : (updatedRound.original_question_id as string);

    const keySnap = await db.collection("question_keys").doc(questionId).get();
    const keyRow = keySnap.data();
    if (!keySnap.exists || !keyRow) {
      throw new RoundServiceError(
        "Protected answer key missing for this question.",
        500
      );
    }

    const subsSnap = await db
      .collection("submissions")
      .where("round_id", "==", params.roundId)
      .where("question_stage", "==", stage)
      .get();

    const mappedSubmissions: SubmissionRecord[] = subsSnap.docs.map((doc) => {
      const s = doc.data();
      return {
        userId: s.user_id as string,
        selectedOptionId: s.selected_option_id as OptionId,
        confidence: s.confidence as ConfidenceLevel,
      };
    });

    const result = classifyFaultLineRound(
      mappedSubmissions,
      keyRow.correct_option_id as OptionId
    );

    const now = new Date().toISOString();
    const aggRef = db
      .collection("round_aggregates")
      .doc(`${params.roundId}_${stage}`);
    await aggRef.set({
      id: aggRef.id,
      round_id: params.roundId,
      squad_id: params.squadId,
      question_stage: stage,
      option_counts: result.optionCounts,
      confidence_counts: result.confidenceCounts,
      valid_submission_count: result.validSubmissionCount,
      classification: result.classification,
      correct_option_id: keyRow.correct_option_id,
      dominant_misconception_option: result.dominantMisconceptionOption,
      recommended_activity: result.recommendedActivity,
      created_at: now,
    });

    const provisionalStatus =
      result.classification === "insufficient_evidence"
        ? "insufficient_evidence"
        : result.classification === "solid"
        ? "solid"
        : result.classification === "fragile"
        ? "fragile"
        : "weak";

    await db.collection("topic_assessments").add({
      squad_id: params.squadId,
      topic_id: updatedRound.topic_id,
      round_id: params.roundId,
      question_stage: stage,
      accuracy: Number(result.accuracy.toFixed(4)),
      classification: result.classification,
      status: provisionalStatus,
      created_at: now,
    });

    const topicAssessSnap = await db
      .collection("topic_assessments")
      .where("topic_id", "==", updatedRound.topic_id)
      .get();

    const topicSummary = aggregateTopicStatus(
      topicAssessSnap.docs.map((d) => {
        const a = d.data();
        return {
          roundId: a.round_id as string,
          questionStage: a.question_stage as QuestionStage,
          classification: a.classification as FaultLineClassification,
          accuracy: Number(a.accuracy),
          createdAt: a.created_at as string,
        };
      })
    );

    await db
      .collection("topics")
      .doc(updatedRound.topic_id as string)
      .update({
        status: topicSummary.status,
        post_discussion_improved: topicSummary.postDiscussionImproved,
      });

    await recordStudyActivity({
      squadId: params.squadId,
      userId: params.userId,
      activityType: "round_revealed",
      summary: `Revealed ${stage} stage — FaultLine classification: ${result.classification.replaceAll("_", " ")}`,
      metadata: {
        roundId: params.roundId,
        classification: result.classification,
      },
    });
  }

  return updatedRound;
}

export async function getRoundClientPayload(params: {
  roundId: string;
  squadId: string;
  userId: string;
}) {
  const db = getAdminDb();

  const roundSnap = await db.collection("quiz_rounds").doc(params.roundId).get();
  const roundData = roundSnap.data();

  if (!roundSnap.exists || !roundData || roundData.squad_id !== params.squadId) {
    throw new RoundServiceError("Assessment round not found.", 404);
  }

  const state = roundData.state as RoundState;
  const round = {
    id: roundSnap.id,
    state,
    twin_question_id: (roundData.twin_question_id as string | null) ?? null,
    topic_id: roundData.topic_id as string,
    original_question_id: roundData.original_question_id as string,
  };

  const [topicSnap, origQSnap, membersSnap, origSubsSnap, twinSubsSnap] =
    await Promise.all([
      db.collection("topics").doc(round.topic_id).get(),
      db.collection("questions").doc(round.original_question_id).get(),
      db
        .collection("squad_members")
        .where("squad_id", "==", params.squadId)
        .get(),
      db
        .collection("submissions")
        .where("round_id", "==", params.roundId)
        .where("question_stage", "==", "original")
        .get(),
      db
        .collection("submissions")
        .where("round_id", "==", params.roundId)
        .where("question_stage", "==", "twin")
        .get(),
    ]);

  const topicData = topicSnap.data();
  const topic = topicSnap.exists && topicData
    ? {
        id: topicSnap.id,
        title: topicData.title as string,
        status: topicData.status as string,
        post_discussion_improved: Boolean(topicData.post_discussion_improved),
      }
    : null;

  const originalQuestion = toClientQuestion(
    origQSnap.id,
    origQSnap.data() ?? {}
  );

  let twinQuestion: ClientQuestion | null = null;
  if (
    round.twin_question_id &&
    (state === "twin_open" ||
      state === "twin_locked" ||
      state === "twin_revealed" ||
      state === "closed")
  ) {
    const twinSnap = await db
      .collection("questions")
      .doc(round.twin_question_id)
      .get();
    if (twinSnap.exists && twinSnap.data()) {
      twinQuestion = toClientQuestion(twinSnap.id, twinSnap.data()!);
    }
  }

  // Only current user's own submissions
  const myOrigDoc = origSubsSnap.docs.find(
    (d) => d.data().user_id === params.userId
  );
  const myTwinDoc = twinSubsSnap.docs.find(
    (d) => d.data().user_id === params.userId
  );

  const myOriginalSubmission = myOrigDoc
    ? {
        selected_option_id: myOrigDoc.data().selected_option_id as OptionId,
        confidence: myOrigDoc.data().confidence as ConfidenceLevel,
      }
    : null;
  const myTwinSubmission = myTwinDoc
    ? {
        selected_option_id: myTwinDoc.data().selected_option_id as OptionId,
        confidence: myTwinDoc.data().confidence as ConfidenceLevel,
      }
    : null;

  // Reveal aggregates & key explanation ONLY after server reveal
  let originalRevealed = null;
  if (isStageRevealed(state, "original")) {
    const [aggSnap, keySnap] = await Promise.all([
      db.collection("round_aggregates").doc(`${params.roundId}_original`).get(),
      db.collection("question_keys").doc(round.original_question_id).get(),
    ]);
    if (aggSnap.exists && aggSnap.data()) {
      const keyData = keySnap.data();
      originalRevealed = {
        aggregate: aggSnap.data() as {
          option_counts: Record<OptionId, number>;
          confidence_counts: Record<ConfidenceLevel, number>;
          valid_submission_count: number;
          classification: FaultLineClassification;
          correct_option_id: OptionId;
          dominant_misconception_option: OptionId | null;
          recommended_activity: string;
        },
        explanation: (keyData?.explanation as string | undefined) ?? null,
        misconceptions:
          (keyData?.misconception_metadata as Record<string, string> | null) ??
          null,
        isCurrentUserFragile: myOriginalSubmission?.confidence === "low",
      };
    }
  }

  let twinRevealed = null;
  if (round.twin_question_id && isStageRevealed(state, "twin")) {
    const [aggSnap, keySnap] = await Promise.all([
      db.collection("round_aggregates").doc(`${params.roundId}_twin`).get(),
      db.collection("question_keys").doc(round.twin_question_id).get(),
    ]);
    if (aggSnap.exists && aggSnap.data()) {
      const keyData = keySnap.data();
      twinRevealed = {
        aggregate: aggSnap.data() as {
          option_counts: Record<OptionId, number>;
          confidence_counts: Record<ConfidenceLevel, number>;
          valid_submission_count: number;
          classification: FaultLineClassification;
          correct_option_id: OptionId;
          dominant_misconception_option: OptionId | null;
          recommended_activity: string;
        },
        explanation: (keyData?.explanation as string | undefined) ?? null,
        misconceptions:
          (keyData?.misconception_metadata as Record<string, string> | null) ??
          null,
        isCurrentUserFragile: myTwinSubmission?.confidence === "low",
      };
    }
  }

  let sourceDocumentName: string | null = null;
  if (originalQuestion.source_document_id) {
    const docSnap = await db
      .collection("documents")
      .doc(originalQuestion.source_document_id)
      .get();
    sourceDocumentName = (docSnap.data()?.file_name as string | undefined) ?? null;
  }

  return {
    round,
    topic,
    squadMemberCount: membersSnap.size,
    originalQuestion,
    twinQuestion,
    sourceDocumentName,
    mySubmissions: {
      original: myOriginalSubmission,
      twin: myTwinSubmission,
    },
    submissionCounts: {
      original: origSubsSnap.size,
      twin: twinSubsSnap.size,
    },
    revealed: {
      original: originalRevealed,
      twin: twinRevealed,
    },
  };
}
