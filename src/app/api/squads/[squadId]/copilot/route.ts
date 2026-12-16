import { orchestrateCopilot } from "@/ai/orchestrator/bloom";
import { CopilotRequestSchema, type CopilotResponse } from "@/ai/schemas/copilot";
import { handleApiError } from "@/lib/api/http";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { cachedCopilot } from "@/services/copilot/usage";

export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ squadId: string }> }) {
  try {
    const { squadId } = await context.params;
    const { user, squad } = await requireApiSquadMember(squadId);
    const limited = checkRateLimit(user.id, "copilot");
    if (limited) return limited;
    const input = CopilotRequestSchema.parse(await request.json().catch(() => null));
    const stream = request.headers.get("accept") === "application/x-ndjson";
    const headers = { "Cache-Control": "private, no-store", Vary: "Accept" };
    const params = { squadId, userId: user.id, subject: squad.subject, examDate: squad.exam_date };
    const encoder = new TextEncoder();
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    const publish = (snapshot: CopilotResponse) => {
      controller?.enqueue(encoder.encode(JSON.stringify(snapshot) + "\n"));
    };
    const body = stream && new ReadableStream<Uint8Array>({
      start(c) { controller = c; },
      cancel() { controller = undefined; },
    });
    // Wait for admission before opening a stream, so cap failures still return HTTP 429.
    const job = await cachedCopilot(user.id, squadId, input, squad.exam_date, () =>
      orchestrateCopilot(params, input, stream ? publish : undefined)
    );
    if (!job) {
      return Response.json({ error: "Daily Study Copilot limit reached. Try again tomorrow." }, { status: 429 });
    }
    if (!body) return Response.json(await job.result, { headers });
    job.result.then(result => {
      publish(result);
      controller?.close();
    }, () => controller?.error());
    return new Response(body, { headers: { ...headers, "Content-Type": "application/x-ndjson" } });
  } catch (error) {
    return handleApiError(error);
  }
}
