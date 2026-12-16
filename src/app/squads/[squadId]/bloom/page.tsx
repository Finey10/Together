import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { BloomClient } from "@/components/bloom/BloomClient";
import type { SourceReference } from "@/types/domain";

export default async function BloomPage({
  params,
  searchParams,
}: {
  params: Promise<{ squadId: string }>;
  searchParams: Promise<{ topicId?: string; roundId?: string }>;
}) {
  const { squadId } = await params;
  const query = await searchParams;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [topicsSnap, roundsSnap, intSnap, propSnap] = await Promise.all([
    db.collection("topics").where("squad_id", "==", squadId).get(),
    db.collection("quiz_rounds").where("squad_id", "==", squadId).get(),
    db.collection("bloom_interactions").where("squad_id", "==", squadId).get(),
    db.collection("action_proposals").where("squad_id", "==", squadId).get(),
  ]);

  const topics = topicsSnap.docs
    .map((t) => ({
      id: t.id,
      title: t.data().title as string,
      status: (t.data().status as string) ?? "unassessed",
      sort_order: (t.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const formattedRounds = roundsSnap.docs
    .map((r) => {
      const data = r.data();
      return {
        id: r.id,
        state: data.state as string,
        topicTitle: topicMap.get(data.topic_id as string) ?? "Round",
        created_at: (data.created_at as string) ?? "",
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10);

  const interactions = intSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        prompt: data.prompt as string,
        intent: data.intent as string,
        response_text: data.response_text as string,
        sources: (data.sources as SourceReference[]) ?? [],
        proposal_id: (data.proposal_id as string | null) ?? null,
        created_at: (data.created_at as string) ?? "",
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20);

  const proposals = propSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        action_type: data.action_type as string,
        summary: data.summary as string,
        proposal_data: (data.proposal_data as Record<string, unknown>) ?? {},
        approval_status: data.approval_status as
          | "pending"
          | "approved"
          | "rejected",
        created_at: (data.created_at as string) ?? "",
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20);

  return (
    <SquadShell squad={squad} user={user}>
      <BloomClient
        squadId={squadId}
        topics={topics}
        rounds={formattedRounds}
        initialTopicId={query.topicId ?? ""}
        initialRoundId={query.roundId ?? ""}
        initialInteractions={interactions}
        initialProposals={proposals}
      />
    </SquadShell>
  );
}
