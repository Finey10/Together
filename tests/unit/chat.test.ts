import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/squads/[squadId]/messages/route";
import { DELETE } from "@/app/api/squads/[squadId]/messages/[messageId]/route";
import { POST as joinCall, PATCH as regenerate } from "@/app/api/squads/[squadId]/call/route";
import { PATCH as updateDiscord } from "@/app/api/squads/[squadId]/discord/route";
import { signSessionToken } from "@/lib/auth/session";
import { DiscordInviteSchema, MessagePageSchema } from "@/lib/validation/chat";
import { ChatText } from "@/components/chat/ChatText";
import { mergeMessages, watchMessages } from "@/components/chat/poll";

const cookie = vi.fn();
vi.mock("next/headers", () => ({ cookies: () => ({ get: cookie }) }));
vi.mock("@/lib/firebase/admin", () => ({ getAdminDb: () => db, isFirebaseAdminConfigured: () => true }));

type Row = Record<string, unknown>;
const store = new Map<string, Row>();
function reference(path: string) {
  return {
    id: path.split("/")[1],
    get: () => ({ id: path.split("/")[1], exists: store.has(path), data: () => store.get(path) }),
    set: (data: Row) => store.set(path, data),
    update: (data: Row) => store.set(path, { ...store.get(path), ...data }),
  };
}
type Ref = ReturnType<typeof reference>;
const tx = {
  get: (ref: Ref) => ref.get(),
  set: (ref: Ref, data: Row) => ref.set(data),
  create: (ref: Ref, data: Row) => ref.set(data),
  update: (ref: Ref, data: Row) => ref.update(data),
};
const db = {
  runTransaction: (run: (transaction: typeof tx) => unknown) => run(tx),
  collection(name: string) {
    let rows = [...store.keys()].filter(path => path.startsWith(name + "/")).map(reference);
    return {
      doc: (id = String(store.size)) => reference(name + "/" + id),
      where(key: string, op: string, value: string) {
        rows = rows.filter(ref => {
          const field = ref.get().data()?.[key];
          return op === "==" ? field === value : String(field) > value;
        });
        return this;
      },
      orderBy(key: string, direction: string) {
        const field = (ref: Ref) => String(ref.get().data()?.[key]);
        rows.sort((a, b) => field(a).localeCompare(field(b)) * (direction === "asc" ? 1 : -1));
        return this;
      },
      limit(n: number) { rows = rows.slice(0, n); return this; },
      get: () => ({ docs: rows.map(ref => ref.get()) }),
    };
  },
};

const request = (body?: unknown) => new Request("https://example.org", {
  method: "POST", body: JSON.stringify(body),
});
const context = (squadId = "s") => ({ params: Promise.resolve({ squadId }) });
const post = (text: string, id = "s") => POST(request({ text }), context(id));
const remove = (messageId: string, squadId = "s") =>
  DELETE(request(), { params: Promise.resolve({ squadId, messageId }) });
const read = (query = "") => GET(new Request("https://example.org/messages?" + query), context());
const page = async (query = "") => MessagePageSchema.parse(await (await read(query)).json());
const discord = (discordInviteLink: string | null) => updateDiscord(request({ discordInviteLink }), context());
function login(uid: string) {
  cookie.mockReturnValue({ value: signSessionToken({ uid, displayName: uid, email: uid + "@example.org" }) });
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-12-16T10:00:00Z") });
  store.clear();
  for (const id of ["s", "other"]) {
    store.set("squads/" + id, { owner_id: "owner", invite_code: "TG-SECRET" });
    for (const uid of ["owner", "alice", "bob"]) {
      store.set("profiles/" + uid, { display_name: uid.toUpperCase() });
      store.set("squad_members/" + id + "_" + uid, { role: uid === "owner" ? "owner" : "member" });
    }
  }
  login("alice");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["guest", "outsider"])("denies %s access to messages, call rooms and Discord settings", async uid => {
  if (uid === "guest") cookie.mockReturnValue(undefined);
  else login(uid);
  const responses = await Promise.all([
    read(), post("hello"), remove("m"), joinCall(request(), context()),
    regenerate(request(), context()), discord("https://discord.gg/abc"),
  ]);
  expect(responses.map(r => r.status)).toEqual(Array(6).fill(uid === "guest" ? 401 : 403));
  expect(store.get("squads/s")?.roomId).toBeUndefined();
});

it("validates message text and pagination and uses the signed author", async () => {
  expect((await post("  ")).status).toBe(400);
  expect((await post("x".repeat(1001))).status).toBe(400);
  expect((await POST(request({ text: "test", user_id: "owner" }), context())).status).toBe(400);
  for (const query of ["since=bad", "limit=0", "limit=51", "limit=1.5"]) {
    expect((await read(query)).status).toBe(400);
  }
  const response = await post("x".repeat(1000));
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({
    message: { user_id: "alice", display_name: "ALICE", squad_id: "s", deleted: false },
  });
});

it("limits a user to 20 sends across squads in a rolling minute", async () => {
  for (let i = 0; i < 20; i++) expect((await post("hello")).status).toBe(201);
  const denied = await post("21", "other");
  expect(denied.status).toBe(429);
  expect(denied.headers.get("retry-after")).toBe("60");
  login("bob");
  expect((await post("unaffected")).status).toBe(201);
  login("alice");
  vi.advanceTimersByTime(59_999);
  expect((await post("early")).status).toBe(429);
  vi.advanceTimersByTime(1);
  expect((await post("allowed")).status).toBe(201);
});

it("loads recent messages and catches up in order without dropping simultaneous sends", async () => {
  await post("first");
  const initial = await page();
  await post("private", "other");
  await post("second");
  await post("third");
  await post("fourth");
  expect((await page("limit=2")).messages.map(m => m.text)).toEqual(["third", "fourth"]);
  const next = await page("limit=2&since=" + initial.cursor);
  expect(next.messages.map(m => m.text)).toEqual(["second", "third"]);
  expect(next.hasMore).toBe(true);
  const last = await page("limit=2&since=" + next.cursor);
  expect(last.messages.map(m => m.text)).toEqual(["fourth"]);
  expect(last.hasMore).toBe(false);
  expect((await page("since=" + last.cursor)).messages).toEqual([]);
});

it.each(["alice", "owner"])("allows %s to soft delete, redacts text and propagates the change", async uid => {
  await post("private");
  await post("later");
  const before = await page();
  const original = before.messages[0]!;
  login("bob");
  expect((await remove(original.id)).status).toBe(403);
  login(uid);
  expect((await remove(original.id, "other")).status).toBe(404);
  expect((await remove(original.id)).status).toBe(200);
  expect(store.get("squad_messages/" + original.id)).toMatchObject({ deleted: true, text: "" });
  const changes = await page("since=" + before.cursor);
  expect(changes.messages).toEqual([{ ...original, deleted: true, text: "" }]);
  const merged = mergeMessages(before.messages, changes.messages);
  expect(mergeMessages(merged, [original])[0]?.text).toBe("");
});

it("creates a stable random Jitsi room and limits regeneration to the owner", async () => {
  const start = await joinCall(request(), context());
  expect(start.status).toBe(303);
  const location = start.headers.get("location");
  expect(location).toMatch(/^https:\/\/meet\.jit\.si\/together-[a-f0-9]{48}$/);
  expect(location).toBe("https://meet.jit.si/together-" + store.get("squads/s")?.roomId);
  login("bob");
  expect((await joinCall(request(), context())).headers.get("location")).toBe(location);
  expect((await regenerate(request(), context())).status).toBe(403);
  login("owner");
  expect((await regenerate(request(), context())).status).toBe(200);
  expect((await joinCall(request(), context())).headers.get("location")).not.toBe(location);
  expect(store.get("squads/s")?.invite_code).toBe("TG-SECRET");
});

it("validates Discord invite hosts and paths and restricts saving and clearing to the owner", async () => {
  const link = "https://discord.gg/test-code";
  expect((await discord(link)).status).toBe(403);
  login("owner");
  for (const invalid of ["http://discord.gg/test", "https://discord.gg.test.org/code",
    "https://discord.gg@evil.org/code", "https://evil.org@discord.gg/code",
    "javascript:alert(1)", "https://discord.com/api/webhooks/abc", "https://discord.com/"]) {
    expect(DiscordInviteSchema.safeParse(invalid).success).toBe(false);
    expect((await discord(invalid)).status).toBe(400);
  }
  for (const valid of [link, "https://discord.com/invite/abc123"]) {
    expect((await discord(valid)).status).toBe(200);
    expect((await page()).discordInviteLink).toBe(valid);
  }
  expect((await discord(null)).status).toBe(200);
  expect((await page()).discordInviteLink).toBeNull();
});

it("escapes XSS and markdown as text and links only safe HTTP and HTTPS URLs", () => {
  const text = '<img src=x onerror="alert(1)"> <script>abc</script> [run](javascript:alert(1)) ' +
    "data:text/html,hello https://alice@evil.org http://example.org https://example.com/?a=1&b=2.";
  const html = renderToStaticMarkup(createElement(ChatText, { text }));
  expect(html).toContain("&lt;img");
  expect(html).toContain("[run](javascript:alert(1))");
  expect(html).not.toMatch(/<img|<script|href="javascript:|href="data:|href="https:\/\/alice@/);
  expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
  expect(html).toContain('href="https://example.com/?a=1&amp;b=2"');
});

it("polls every three seconds, backs off when idle, pauses when hidden and cleans up", async () => {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("document", doc);
  const cursor = "2026-12-16T10:00:00.000Z";
  const fetchMock = vi.fn(async () => Response.json({ messages: [], cursor, hasMore: false, discordInviteLink: null }));
  vi.stubGlobal("fetch", fetchMock);
  const stop = watchMessages("/messages", vi.fn(), vi.fn());
  await vi.advanceTimersByTimeAsync(3000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock).toHaveBeenLastCalledWith(expect.stringContaining("since=" + encodeURIComponent(cursor)), expect.anything());
  await vi.advanceTimersByTimeAsync(30_000);
  expect(fetchMock).toHaveBeenCalledTimes(11);
  doc.dispatchEvent(new Event("keydown"));
  await vi.advanceTimersByTimeAsync(1);
  expect(fetchMock).toHaveBeenCalledTimes(12);
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetchMock).toHaveBeenCalledTimes(12);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(fetchMock).toHaveBeenCalledTimes(13);
  stop();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetchMock).toHaveBeenCalledTimes(13);
});
