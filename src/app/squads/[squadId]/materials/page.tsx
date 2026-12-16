import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { MaterialsClient } from "@/components/squads/MaterialsClient";

export default async function MaterialsPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [docsSnap, topicsSnap] = await Promise.all([
    db.collection("documents").where("squad_id", "==", squadId).get(),
    db.collection("topics").where("squad_id", "==", squadId).get(),
  ]);

  const formattedDocs = docsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        file_name: data.file_name as string,
        file_size: Number(data.file_size ?? 0),
        page_count: Number(data.page_count ?? 0),
        processing_status: data.processing_status as
          | "pending"
          | "processing"
          | "processed"
          | "failed",
        error_message: (data.error_message as string | null) ?? null,
        topic_id: (data.topic_id as string | null) ?? null,
        created_at: (data.created_at as string) ?? "",
        uploaderName:
          (data.uploader_name as string | undefined) ?? "Squad Member",
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const topics = topicsSnap.docs
    .map((t) => ({
      id: t.id,
      title: t.data().title as string,
      sort_order: (t.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <SquadShell squad={squad} user={user}>
      <MaterialsClient
        squadId={squadId}
        initialDocuments={formattedDocs}
        topics={topics}
      />
    </SquadShell>
  );
}
