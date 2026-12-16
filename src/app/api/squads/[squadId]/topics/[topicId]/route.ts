import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { UpdateTopicSchema } from "@/lib/validation/schemas";
import { handleApiError } from "@/lib/api/http";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ squadId: string; topicId: string }> }
) {
  try {
    const { squadId, topicId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = UpdateTopicSchema.parse(body);
    const db = getAdminDb();

    const topicRef = db.collection("topics").doc(topicId);
    const topicSnap = await topicRef.get();
    if (!topicSnap.exists || topicSnap.data()?.squad_id !== squadId) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    const updateFields: Record<string, unknown> = {};
    if (parsed.title !== undefined) updateFields.title = parsed.title;
    if (parsed.description !== undefined)
      updateFields.description = parsed.description;
    if (parsed.isPrepared !== undefined)
      updateFields.is_prepared = parsed.isPrepared;
    if (parsed.parentTopicId !== undefined)
      updateFields.parent_topic_id = parsed.parentTopicId;

    await topicRef.update(updateFields);
    const updatedSnap = await topicRef.get();

    if (parsed.isPrepared !== undefined) {
      const claimRef = db
        .collection("topic_claims")
        .doc(`${topicId}_${user.id}`);
      await claimRef.set({
        id: claimRef.id,
        topic_id: topicId,
        squad_id: squadId,
        user_id: user.id,
        status: parsed.isPrepared ? "prepared" : "unprepared",
        created_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      topic: { id: updatedSnap.id, ...updatedSnap.data() },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ squadId: string; topicId: string }> }
) {
  try {
    const { squadId, topicId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const topicRef = db.collection("topics").doc(topicId);
    const topicSnap = await topicRef.get();
    if (!topicSnap.exists || topicSnap.data()?.squad_id !== squadId) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    await topicRef.delete();
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
