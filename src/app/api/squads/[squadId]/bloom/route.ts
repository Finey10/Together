import { checkRateLimit } from "@/lib/api/rate-limit";
import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { BloomRequestSchema } from "@/lib/validation/schemas";
import { orchestrateBloomRequest } from "@/ai/orchestrator/bloom";
import { handleApiError } from "@/lib/api/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const limited = checkRateLimit(user.id, "bloomHistory");
    if (limited) return limited;
    const db = getAdminDb();

    const [intSnap, propSnap] = await Promise.all([
      db
        .collection("bloom_interactions")
        .where("squad_id", "==", squadId)
        .get(),
      db
        .collection("action_proposals")
        .where("squad_id", "==", squadId)
        .get(),
    ]);

    const interactions = intSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) =>
        String((b as { created_at?: string }).created_at ?? "").localeCompare(
          String((a as { created_at?: string }).created_at ?? "")
        )
      )
      .slice(0, 20);

    const proposals = propSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) =>
        String((b as { created_at?: string }).created_at ?? "").localeCompare(
          String((a as { created_at?: string }).created_at ?? "")
        )
      )
      .slice(0, 20);

    return NextResponse.json({ interactions, proposals });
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
    const { user, squad } = await requireApiSquadMember(squadId);
    const limited = checkRateLimit(user.id, "bloom");
    if (limited) return limited;
    const body = await request.json();
    const parsed = BloomRequestSchema.parse(body);

    const result = await orchestrateBloomRequest({
      squadId,
      squadName: squad.name,
      subject: squad.subject,
      userId: user.id,
      prompt: parsed.prompt,
      topicId: parsed.topicId ?? null,
      roundId: parsed.roundId ?? null,
      operation: parsed.operation,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
