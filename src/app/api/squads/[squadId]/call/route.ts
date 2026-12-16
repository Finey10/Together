import { handleApiError } from "@/lib/api/http";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { callRoom } from "@/services/squads/chat";

type Context = { params: Promise<{ squadId: string }> };

// A native form opens the new tab during the click, before the room transaction finishes.
export async function POST(_request: Request, context: Context) {
  try {
    const { squadId } = await context.params;
    const member = await requireApiSquadMember(squadId);
    const url = await callRoom(member, false);
    return new Response(null, {
      status: 303,
      headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(_request: Request, context: Context) {
  try {
    const { squadId } = await context.params;
    const member = await requireApiSquadMember(squadId);
    await callRoom(member, true);
    return Response.json({ regenerated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
