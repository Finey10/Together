import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { SubmitAnswerSchema } from "@/lib/validation/schemas";
import { submitRoundAnswer } from "@/services/assessments/round-service";
import { handleApiError } from "@/lib/api/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string; roundId: string }> }
) {
  try {
    const { squadId, roundId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = SubmitAnswerSchema.parse(body);

    const submission = await submitRoundAnswer({
      roundId,
      squadId,
      userId: user.id,
      questionStage: parsed.questionStage,
      selectedOptionId: parsed.selectedOptionId,
      confidence: parsed.confidence,
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
