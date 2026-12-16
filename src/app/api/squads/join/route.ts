import { checkRateLimit } from "@/lib/api/rate-limit";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/squad-auth";
import { JoinSquadSchema } from "@/lib/validation/schemas";
import { joinSquadByInviteCode } from "@/services/squads/squad-service";
import { handleApiError } from "@/lib/api/http";

function invalidInvite() {
  return NextResponse.json({ error: "Invalid or expired invite code." }, { status: 404 });
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const limited = checkRateLimit(user.id, "joinSquad");
    if (limited) return limited;
    const body = await request.json();
    const parsed = JoinSquadSchema.safeParse(body);
    if (!parsed.success) return invalidInvite();

    const result = await joinSquadByInviteCode({
      userId: user.id,
      displayName: user.displayName,
      inviteCode: parsed.data.inviteCode,
    });

    if (!result) return invalidInvite();
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
