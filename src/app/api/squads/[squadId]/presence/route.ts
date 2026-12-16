import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";

export async function POST(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const now = Date.now();
    await db
      .collection("squad_presence")
      .doc(`${squadId}_${user.id}`)
      .set(
        {
          squad_id: squadId,
          user_id: user.id,
          display_name: user.displayName,
          last_seen: now,
        },
        { merge: true }
      );

    const snap = await db
      .collection("squad_presence")
      .where("squad_id", "==", squadId)
      .get();

    const cutoff = now - 65_000;
    const onlineUsers = snap.docs
      .map((d) => d.data())
      .filter((d) => Number(d.last_seen ?? 0) >= cutoff)
      .map((d) => ({
        userId: d.user_id as string,
        displayName: d.display_name as string,
      }));

    return NextResponse.json({ onlineUsers });
  } catch (err) {
    return handleApiError(err);
  }
}
