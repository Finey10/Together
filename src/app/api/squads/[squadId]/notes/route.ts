import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { ResolutionNoteCreateSchema } from "@/lib/validation/schemas";
import { handleApiError } from "@/lib/api/http";
import { recordStudyActivity } from "@/services/squads/squad-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const [notesSnap, versionsSnap, topicsSnap] = await Promise.all([
      db.collection("resolution_notes").where("squad_id", "==", squadId).get(),
      db
        .collection("resolution_note_versions")
        .where("squad_id", "==", squadId)
        .get(),
      db.collection("topics").where("squad_id", "==", squadId).get(),
    ]);

    const topicMap = new Map(
      topicsSnap.docs.map((t) => [t.id, t.data().title as string])
    );

    const notes = notesSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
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
      .sort((a, b) =>
        String((b as { updated_at?: string }).updated_at ?? "").localeCompare(
          String((a as { updated_at?: string }).updated_at ?? "")
        )
      );

    const versions = versionsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          note_id: data.note_id as string,
          version: data.version as number,
          content: data.content as string,
          created_at: data.created_at as string,
          editor: {
            display_name:
              (data.edited_by_name as string | undefined) ?? "Member",
          },
        };
      })
      .sort((a, b) => b.version - a.version);

    return NextResponse.json({ notes, versions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = ResolutionNoteCreateSchema.parse(body);
    const db = getAdminDb();

    const now = new Date().toISOString();
    const noteRef = db.collection("resolution_notes").doc();
    const note = {
      id: noteRef.id,
      squad_id: squadId,
      topic_id: parsed.topicId,
      round_id: parsed.roundId ?? null,
      title: parsed.title,
      content: parsed.content,
      source_references: parsed.sourceReferences,
      version: 1,
      created_by: user.id,
      created_by_name: user.displayName,
      approved_by: null,
      approved_by_name: null,
      approval_status: "pending",
      created_at: now,
      updated_at: now,
    };

    await noteRef.set(note);

    const verRef = db.collection("resolution_note_versions").doc();
    await verRef.set({
      id: verRef.id,
      note_id: note.id,
      squad_id: squadId,
      version: 1,
      content: parsed.content,
      edited_by: user.id,
      edited_by_name: user.displayName,
      created_at: now,
    });

    await recordStudyActivity({
      squadId,
      userId: user.id,
      activityType: "note_created",
      summary: `Drafted resolution note "${parsed.title}"`,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
