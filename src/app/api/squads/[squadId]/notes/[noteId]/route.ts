import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { ResolutionNoteUpdateSchema } from "@/lib/validation/schemas";
import { handleApiError } from "@/lib/api/http";
import { recordStudyActivity } from "@/services/squads/squad-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ squadId: string; noteId: string }> }
) {
  try {
    const { squadId, noteId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = ResolutionNoteUpdateSchema.parse(body);
    const db = getAdminDb();

    const noteRef = db.collection("resolution_notes").doc(noteId);
    const existingSnap = await noteRef.get();
    const existing = existingSnap.data();

    if (!existingSnap.exists || !existing || existing.squad_id !== squadId) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const contentChanged =
      parsed.content !== undefined && parsed.content !== existing.content;
    const nextVersion = contentChanged
      ? Number(existing.version ?? 1) + 1
      : Number(existing.version ?? 1);

    const updatePayload: Record<string, unknown> = {
      updated_at: now,
      version: nextVersion,
    };

    if (parsed.title !== undefined) updatePayload.title = parsed.title;
    if (parsed.content !== undefined) updatePayload.content = parsed.content;
    if (parsed.approvalStatus !== undefined) {
      updatePayload.approval_status = parsed.approvalStatus;
      updatePayload.approved_by =
        parsed.approvalStatus === "approved" ? user.id : null;
      updatePayload.approved_by_name =
        parsed.approvalStatus === "approved" ? user.displayName : null;
    }

    await noteRef.update(updatePayload);

    if (contentChanged && parsed.content) {
      const verRef = db.collection("resolution_note_versions").doc();
      await verRef.set({
        id: verRef.id,
        note_id: noteId,
        squad_id: squadId,
        version: nextVersion,
        content: parsed.content,
        edited_by: user.id,
        edited_by_name: user.displayName,
        created_at: now,
      });
    }

    const updatedSnap = await noteRef.get();
    const updated = { id: updatedSnap.id, ...updatedSnap.data() };

    if (parsed.approvalStatus === "approved") {
      await recordStudyActivity({
        squadId,
        userId: user.id,
        activityType: "note_approved",
        summary: `Approved shared Resolution Note "${String((updated as { title?: string }).title ?? "")}"`,
      });
    }

    return NextResponse.json({ note: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
