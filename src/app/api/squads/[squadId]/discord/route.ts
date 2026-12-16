import { handleApiError } from "@/lib/api/http";
import { AuthorizationError, requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { DiscordUpdateSchema } from "@/lib/validation/chat";

export async function PATCH(request: Request, context: { params: Promise<{ squadId: string }> }) {
  try {
    const { squadId } = await context.params;
    const { user, squad } = await requireApiSquadMember(squadId);
    if (user.id !== squad.owner_id) throw new AuthorizationError("Only the owner can set a Discord invite.");
    const { discordInviteLink } = DiscordUpdateSchema.parse(await request.json().catch(() => null));
    await getAdminDb().collection("squads").doc(squad.id).update({ discord_invite_link: discordInviteLink });
    return Response.json({ discordInviteLink });
  } catch (error) {
    return handleApiError(error);
  }
}
