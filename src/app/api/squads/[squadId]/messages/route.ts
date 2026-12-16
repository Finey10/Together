import { handleApiError } from "@/lib/api/http";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { MessageInputSchema, MessageQuerySchema } from "@/lib/validation/chat";
import { listMessages, sendMessage } from "@/services/squads/chat";

type Context = { params: Promise<{ squadId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { squadId } = await context.params;
    const member = await requireApiSquadMember(squadId);
    const query = MessageQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return Response.json(await listMessages(member, query), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { squadId } = await context.params;
    const member = await requireApiSquadMember(squadId);
    const { text } = MessageInputSchema.parse(await request.json().catch(() => null));
    const result = await sendMessage(member, text);
    if (result.retryAfter) {
      return Response.json({ error: "Limit of 20 messages per minute. Try again shortly." }, {
        status: 429, headers: { "Retry-After": String(result.retryAfter) },
      });
    }
    return Response.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
