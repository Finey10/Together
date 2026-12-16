import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";

const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  peerExplainerOptIn: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const parsed = UpdateProfileSchema.parse(body);
    const db = getAdminDb();

    const updateFields: Record<string, unknown> = {};
    if (parsed.displayName !== undefined)
      updateFields.display_name = parsed.displayName;
    if (parsed.peerExplainerOptIn !== undefined)
      updateFields.peer_explainer_opt_in = parsed.peerExplainerOptIn;

    const profileRef = db.collection("profiles").doc(user.id);
    await profileRef.set(updateFields, { merge: true });
    const updatedSnap = await profileRef.get();

    return NextResponse.json({
      profile: { id: updatedSnap.id, ...updatedSnap.data() },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
