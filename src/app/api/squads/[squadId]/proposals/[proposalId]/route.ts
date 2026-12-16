import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { resolveActionProposal } from "@/services/proposals/proposal-service";
import { handleApiError } from "@/lib/api/http";

const ResolveSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ squadId: string; proposalId: string }> }
) {
  try {
    const { squadId, proposalId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = ResolveSchema.parse(body);

    const proposal = await resolveActionProposal({
      proposalId,
      squadId,
      userId: user.id,
      userDisplayName: user.displayName,
      decision: parsed.decision,
    });

    return NextResponse.json({ proposal });
  } catch (err) {
    return handleApiError(err);
  }
}
