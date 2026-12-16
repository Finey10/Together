import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { AssessmentsClient } from "@/components/assessments/AssessmentsClient";
import type { ClientQuestion, QuestionOption, VerificationStatus } from "@/types/domain";

export default async function AssessmentsPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [topicsSnap, questionsSnap, roundsSnap] = await Promise.all([
    db.collection("topics").where("squad_id", "==", squadId).get(),
    db.collection("questions").where("squad_id", "==", squadId).get(),
    db.collection("quiz_rounds").where("squad_id", "==", squadId).get(),
  ]);

  const topics = topicsSnap.docs
    .map((d) => ({
      id: d.id,
      title: d.data().title as string,
      sort_order: (d.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const questions: ClientQuestion[] = questionsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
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
        created_at: (data.created_at as string) ?? "",
      };
    })
    .filter((q) => !q.is_twin && q.verification_status !== "rejected")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const formattedRounds = roundsSnap.docs
    .map((d) => {
      const r = d.data();
      return {
        id: d.id,
        topic_id: r.topic_id as string,
        state: r.state as string,
        created_at: (r.created_at as string) ?? "",
        hasTwin: Boolean(r.twin_question_id),
        topicTitle: topicMap.get(r.topic_id as string) ?? "Topic",
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <SquadShell squad={squad} user={user}>
      <AssessmentsClient
        squadId={squadId}
        topics={topics}
        initialQuestions={questions}
        initialRounds={formattedRounds}
      />
    </SquadShell>
  );
}
