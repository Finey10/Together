import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  aggregateTopicStatus,
  findSuggestedPeerExplainers,
} from "@/services/faultline/topic-status";
import { handleApiError } from "@/lib/api/http";
import type {
  ConfidenceLevel,
  FaultLineClassification,
  PeerEvidenceRecord,
  QuestionStage,
} from "@/types/domain";

const REVEALED_STATES = new Set([
  "revealed",
  "twin_open",
  "twin_locked",
  "twin_revealed",
  "closed",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const [
      topicsSnap,
      roundsSnap,
      aggregatesSnap,
      assessmentsSnap,
      membersSnap,
      submissionsSnap,
    ] = await Promise.all([
      db.collection("topics").where("squad_id", "==", squadId).get(),
      db.collection("quiz_rounds").where("squad_id", "==", squadId).get(),
      db.collection("round_aggregates").where("squad_id", "==", squadId).get(),
      db.collection("topic_assessments").where("squad_id", "==", squadId).get(),
      db.collection("squad_members").where("squad_id", "==", squadId).get(),
      db.collection("submissions").where("squad_id", "==", squadId).get(),
    ]);

    const topics = topicsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .sort(
        (a, b) => ((a.sort_order as number) ?? 0) - ((b.sort_order as number) ?? 0)
      );

    const revealedRounds = roundsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .filter((r) => REVEALED_STATES.has(String(r.state)))
      .sort((a, b) =>
        String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))
      );

    const revealedRoundIds = new Set(revealedRounds.map((r) => r.id as string));

    const aggregates = aggregatesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .filter((a) => revealedRoundIds.has(String(a.round_id)))
      .sort((a, b) =>
        String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))
      );

    const assessments = assessmentsSnap.docs.map((d) => d.data());

    // Load member profiles for peer explainer opt-in
    const profileMap = new Map<
      string,
      { displayName: string; optIn: boolean }
    >();
    await Promise.all(
      membersSnap.docs.map(async (m) => {
        const uid = m.data().user_id as string;
        const profSnap = await db.collection("profiles").doc(uid).get();
        const prof = profSnap.data();
        profileMap.set(uid, {
          displayName:
            (prof?.display_name as string | undefined) ??
            (m.data().display_name as string | undefined) ??
            "Student",
          optIn: (prof?.peer_explainer_opt_in as boolean | undefined) ?? true,
        });
      })
    );

    const questionIds = Array.from(
      new Set(
        revealedRounds
          .flatMap((r) => [r.original_question_id, r.twin_question_id])
          .filter((x): x is string => typeof x === "string" && x.length > 0)
      )
    );

    const keyMap = new Map<string, string>();
    await Promise.all(
      questionIds.map(async (qId) => {
        const kSnap = await db.collection("question_keys").doc(qId).get();
        if (kSnap.exists && kSnap.data()?.correct_option_id) {
          keyMap.set(qId, kSnap.data()!.correct_option_id as string);
        }
      })
    );

    const roundLookup = new Map(
      revealedRounds.map((r) => [r.id as string, r])
    );

    const topicSummaries = topics.map((topic) => {
      const topicAssessments = assessments
        .filter((a) => a.topic_id === topic.id)
        .map((a) => ({
          roundId: a.round_id as string,
          questionStage: a.question_stage as QuestionStage,
          classification: a.classification as FaultLineClassification,
          accuracy: Number(a.accuracy),
          createdAt: a.created_at as string,
        }));

      const summary = aggregateTopicStatus(topicAssessments);

      let peerExplainers: ReturnType<typeof findSuggestedPeerExplainers> = [];
      if (summary.status === "weak" || summary.status === "fragile") {
        const evidence: PeerEvidenceRecord[] = [];
        for (const subDoc of submissionsSnap.docs) {
          const sub = subDoc.data();
          const round = roundLookup.get(sub.round_id as string);
          if (!round || round.topic_id !== topic.id) continue;

          if (
            sub.question_stage === "twin" &&
            round.state !== "twin_revealed" &&
            round.state !== "closed"
          ) {
            continue;
          }

          const qId =
            sub.question_stage === "twin"
              ? (round.twin_question_id as string | null)
              : (round.original_question_id as string);
          if (!qId) continue;

          const correctOpt = keyMap.get(qId);
          const prof = profileMap.get(sub.user_id as string);
          if (!correctOpt || !prof) continue;

          evidence.push({
            userId: sub.user_id as string,
            displayName: prof.displayName,
            optIn: prof.optIn,
            questionId: qId,
            isCorrect: sub.selected_option_id === correctOpt,
            confidence: sub.confidence as ConfidenceLevel,
          });
        }
        peerExplainers = findSuggestedPeerExplainers(
          topic.title as string,
          evidence
        );
      }

      return {
        ...topic,
        summary,
        peerExplainers,
      };
    });

    return NextResponse.json({
      topicSummaries,
      aggregates,
      rounds: revealedRounds,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
