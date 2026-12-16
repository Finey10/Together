import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { StartRoundSchema } from "@/lib/validation/schemas";
import { startAssessmentRound } from "@/services/assessments/round-service";
import { handleApiError } from "@/lib/api/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const [roundsSnap, topicsSnap] = await Promise.all([
      db.collection("quiz_rounds").where("squad_id", "==", squadId).get(),
      db.collection("topics").where("squad_id", "==", squadId).get(),
    ]);

    const topicMap = new Map(
      topicsSnap.docs.map((t) => [t.id, t.data().title as string])
    );

    const rounds = roundsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          topic: { title: topicMap.get(data.topic_id as string) ?? "Topic" },
        };
      })
      .sort((a, b) =>
        String((b as { created_at?: string }).created_at ?? "").localeCompare(
          String((a as { created_at?: string }).created_at ?? "")
        )
      );

    return NextResponse.json({ rounds });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = StartRoundSchema.parse(body);

    const round = await startAssessmentRound({
      squadId,
      topicId: parsed.topicId,
      questionId: parsed.questionId,
      userId: user.id,
    });

    return NextResponse.json({ round }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
