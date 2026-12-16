import { MessagePageSchema, type SquadMessage } from "@/lib/validation/chat";

export function mergeMessages(existing: SquadMessage[], incoming: SquadMessage[]) {
  if (!incoming.length) return existing;
  const byId = new Map(existing.map(message => [message.id, message]));
  for (const message of incoming) {
    // A slow response started before deletion must never restore the text.
    if (!byId.get(message.id)?.deleted) byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export type ChatState = "loading" | "connected" | "retrying" | "denied";

export function watchMessages(
  endpoint: string,
  receive: (messages: SquadMessage[], discord: string | null) => void,
  status: (state: ChatState) => void
) {
  let cursor: string | null = null;
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastActivity = Date.now();
  let failures = 0;
  let stopped = false;

  function schedule(delay: number) {
    clearTimeout(timer);
    if (!document.hidden && !stopped) timer = setTimeout(poll, delay);
  }

  async function poll() {
    if (document.hidden || stopped || request) return;
    const current = new AbortController();
    request = current;
    const params = new URLSearchParams({ limit: "50" });
    if (cursor) params.set("since", cursor);
    try {
      const res = await fetch(endpoint + "?" + params, {
        cache: "no-store", signal: AbortSignal.any([current.signal, AbortSignal.timeout(15_000)]),
      });
      if (current.signal.aborted) return;
      if ([401, 403, 404].includes(res.status)) {
        stopped = true;
        status("denied");
        return;
      }
      if (!res.ok) throw new Error("Chat unavailable");
      const page = MessagePageSchema.parse(await res.json());
      if (current.signal.aborted) return;
      cursor = page.cursor;
      receive(page.messages, page.discordInviteLink);
      status("connected");
      failures = 0;
      const idle = Date.now() - lastActivity;
      schedule(page.hasMore ? 0 : idle >= 120_000 ? 30_000 : idle >= 30_000 ? 10_000 : 3000);
    } catch {
      if (!current.signal.aborted) {
        status("retrying");
        schedule(Math.min(30_000, 3000 * 2 ** failures++));
      }
    } finally {
      if (request === current) request = undefined;
    }
  }

  function activity() {
    const wasIdle = Date.now() - lastActivity >= 30_000;
    lastActivity = Date.now();
    if (wasIdle && !failures && !request) schedule(0);
  }

  function visibility() {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
    lastActivity = Date.now();
    if (!document.hidden) void poll();
  }

  const events = ["pointerdown", "keydown", "scroll"] as const;
  document.addEventListener("visibilitychange", visibility);
  for (const event of events) document.addEventListener(event, activity, true);
  void poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
    request?.abort();
    document.removeEventListener("visibilitychange", visibility);
    for (const event of events) document.removeEventListener(event, activity, true);
  };
}
