import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { NotesClient } from "@/components/notes/NotesClient";
import type { SourceReference } from "@/types/domain";

export default async function NotesPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [notesSnap, versionsSnap, topicsSnap] = await Promise.all([
    db.collection("resolution_notes").where("squad_id", "==", squadId).get(),
    db
      .collection("resolution_note_versions")
      .where("squad_id", "==", squadId)
      .get(),
    db.collection("topics").where("squad_id", "==", squadId).get(),
  ]);

  const topics = topicsSnap.docs
    .map((t) => ({
      id: t.id,
      title: t.data().title as string,
      sort_order: (t.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const formattedNotes = notesSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        topic_id: data.topic_id as string,
        title: data.title as string,
        content: data.content as string,
        source_references: (data.source_references as SourceReference[]) ?? [],
        version: Number(data.version ?? 1),
        approval_status: data.approval_status as
          | "pending"
          | "approved"
          | "rejected",
        created_at: (data.created_at as string) ?? "",
        updated_at: (data.updated_at as string) ?? "",
        topic: { title: topicMap.get(data.topic_id as string) ?? "Topic" },
        author: {
          display_name:
            (data.created_by_name as string | undefined) ?? "Squad Member",
        },
        approver: data.approved_by_name
          ? { display_name: data.approved_by_name as string }
          : null,
      };
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const formattedVersions = versionsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        note_id: data.note_id as string,
        version: Number(data.version ?? 1),
        content: data.content as string,
        created_at: (data.created_at as string) ?? "",
        editor: {
          display_name:
            (data.edited_by_name as string | undefined) ?? "Member",
        },
      };
    })
    .sort((a, b) => b.version - a.version);

  return (
    <SquadShell squad={squad} user={user}>
      <NotesClient
        squadId={squadId}
        topics={topics}
        initialNotes={formattedNotes}
        initialVersions={formattedVersions}
      />
    </SquadShell>
  );
}
