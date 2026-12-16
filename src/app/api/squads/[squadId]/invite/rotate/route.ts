import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/http";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { rotateInviteCode } from "@/services/squads/squad-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const invite = await rotateInviteCode(squadId, user.id);
    if (!invite) {
      return NextResponse.json(
        { error: "Only the squad owner can rotate the invite code." },
        { status: 403 }
      );
    }
    return NextResponse.json(invite);
  } catch (err) {
    return handleApiError(err);
  }
}
