import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { TransitionRoundSchema } from "@/lib/validation/schemas";
import {
  getRoundClientPayload,
  transitionRoundState,
} from "@/services/assessments/round-service";
import { handleApiError } from "@/lib/api/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string; roundId: string }> }
) {
  try {
    const { squadId, roundId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);

    const payload = await getRoundClientPayload({
      roundId,
      squadId,
      userId: user.id,
    });

    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ squadId: string; roundId: string }> }
) {
  try {
    const { squadId, roundId } = await context.params;
    const { user, squad } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = TransitionRoundSchema.parse(body);

    await transitionRoundState({
      roundId,
      squadId,
      userId: user.id,
      ownerId: squad.owner_id,
      targetState: parsed.targetState,
    });

    const payload = await getRoundClientPayload({
      roundId,
      squadId,
      userId: user.id,
    });

    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err);
  }
}
