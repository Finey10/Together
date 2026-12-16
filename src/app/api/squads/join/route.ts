import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/squad-auth";
import { JoinSquadSchema } from "@/lib/validation/schemas";
import { joinSquadByInviteCode } from "@/services/squads/squad-service";
import { handleApiError } from "@/lib/api/http";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const parsed = JoinSquadSchema.parse(body);

    const result = await joinSquadByInviteCode({
      userId: user.id,
      displayName: user.displayName,
      inviteCode: parsed.inviteCode,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({
      squad: result.squad,
      alreadyMember: result.alreadyMember,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
