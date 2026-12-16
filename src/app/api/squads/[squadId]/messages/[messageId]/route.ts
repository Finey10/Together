import { handleApiError } from "@/lib/api/http";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { MessageIdSchema } from "@/lib/validation/chat";
import { deleteMessage } from "@/services/squads/chat";

export async function DELETE(
  _request: Request, context: { params: Promise<{ squadId: string; messageId: string }> }
) {
  try {
    const { squadId, messageId } = await context.params;
    const member = await requireApiSquadMember(squadId);
    return Response.json({ message: await deleteMessage(member, MessageIdSchema.parse(messageId)) });
  } catch (error) {
    return handleApiError(error);
  }
}
