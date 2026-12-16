import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { TopicsClient } from "@/components/squads/TopicsClient";
import type { TopicStatus } from "@/types/domain";

export default async function TopicsPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const topicsSnap = await db
    .collection("topics")
    .where("squad_id", "==", squadId)
    .get();

  const topics = topicsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title as string,
        description: (data.description as string) ?? "",
        parent_topic_id: (data.parent_topic_id as string | null) ?? null,
        status: (data.status as TopicStatus) ?? "unassessed",
        is_prepared: Boolean(data.is_prepared),
        sort_order: (data.sort_order as number) ?? 0,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <SquadShell squad={squad} user={user}>
      <TopicsClient squadId={squadId} initialTopics={topics} />
    </SquadShell>
  );
}
