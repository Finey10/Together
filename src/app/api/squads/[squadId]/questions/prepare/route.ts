import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { PrepareQuestionsSchema } from "@/lib/validation/schemas";
import { prepareVerifiedQuestionPair } from "@/ai/orchestrator/bloom";
import { handleApiError } from "@/lib/api/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = PrepareQuestionsSchema.parse(body);

    const results = [];
    for (let i = 0; i < parsed.count; i += 1) {
      const outcome = await prepareVerifiedQuestionPair({
        squadId,
        topicId: parsed.topicId,
        userId: user.id,
        difficulty: parsed.difficulty,
      });
      results.push(outcome);
    }

    const verifiedCount = results.filter((r) => r.verified).length;
    if (verifiedCount === 0) {
      return NextResponse.json(
        {
          error:
            results[0]?.failureReason ??
            "Generated question failed independent verification. Try adding clearer PDF notes or use the manual question fallback.",
          results,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      verifiedCount,
      results,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
