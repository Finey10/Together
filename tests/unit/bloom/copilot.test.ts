import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { orchestrateCopilot, routeCopilotAgents } from "@/ai/orchestrator/bloom";
import {
  ClassificationSchema, CopilotRequestSchema, CopilotResponseSchema, ExplanationResultSchema,
  type CopilotResponse,
} from "@/ai/schemas/copilot";
import { GeneratedQuestionPairSchema, IndependentVerificationSchema } from "@/ai/schemas/bloom-schemas";
import { POST } from "@/app/api/squads/[squadId]/copilot/route";
import { signSessionToken } from "@/lib/auth/session";
import { cachedCopilot, COPILOT_DAILY_CAP } from "@/services/copilot/usage";
import { studyWindow } from "@/services/copilot/focus";
import { CopilotResults, StudyCopilot } from "@/components/dashboard/StudyCopilot";

const generate = vi.fn();
const cookie = vi.fn();
vi.mock("@/ai/providers/gemini-provider", () => ({
  getAIProvider: () => ({ isConfigured: () => true, generateStructured: generate }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: cookie }) }));
vi.mock("@/lib/firebase/admin", () => ({ isFirebaseAdminConfigured: () => true, getAdminDb: () => db }));

type Row = Record<string, unknown>;
const records = new Map<string, Row>();
const reads: string[] = [];
const set = (ref: { path: string }, value: Row) => records.set(ref.path, value);
let counter = 0;
const db = {
  collection(name: string) {
    const filters: [string, unknown][] = [];
    return {
      where(key: string, op: string, value: unknown) {
        expect(op).toBe("==");
        filters.push([key, value]);
        return this;
      },
      get() {
        if (["submissions", "topic_claims"].includes(name)) {
          expect(filters).toContainEqual(["squad_id", "s"]);
          expect(filters).toContainEqual(["user_id", "alice"]);
        }
        return { docs: [...records].flatMap(([path, row]) =>
          path.startsWith(name + "/") && filters.every(([key, value]) => row[key] === value)
            ? [{ id: path.split("/")[1], data: () => row }] : []) };
      },
      doc(id = String(++counter)) {
        const path = name + "/" + id;
        return {
          id, path,
          get() {
            reads.push(path);
            return { exists: records.has(path), data: () => records.get(path) };
          },
        };
      },
    };
  },
  batch: () => ({ set, commit: vi.fn() }),
  runTransaction: (fn: (tx: unknown) => unknown) =>
    fn({ get: (ref: { get: () => unknown }) => ref.get(), set }),
};
const context = { squadId: "s", userId: "alice", examDate: null, subject: "Operating Systems" };
const quote = "Deadlock occurs when processes wait for one another.";
const explanation = {
  sentences: ["Processes share resources.", "Each can wait for the other.", "Neither moves."],
  keyPoints: ["Hold", "Wait", "Cycle"], example: "Two locked files.", memoryTrick: "Think of a circle.",
};
const mcq = {
  questionText: "Which condition prevents forward progress?",
  options: ["A", "B", "C", "D"].map(id => ({ id, text: "Choice " + id, misconceptionTag: "private tag" })),
  sourceQuote: quote, sourceDocumentId: "book", sourcePage: 4,
  correctOptionId: "B", explanation: "private answer explanation",
};
const agreement = {
  selectedOptionId: "B", supportedBySource: true, isUnambiguous: true, reasoning: "private reasoning",
};
const ask = (prompt: string) => orchestrateCopilot(context, { prompt });
const post = (body: unknown, stream = false) => POST(new Request("https://example.org", {
  method: "POST", body: JSON.stringify(body),
  headers: { Accept: stream ? "application/x-ndjson" : "application/json" },
}), { params: Promise.resolve({ squadId: "s" }) });

beforeEach(() => {
  vi.stubEnv("YOUTUBE_API_KEY", "");
  records.clear();
  reads.length = 0;
  generate.mockReset();
  cookie.mockReturnValue({ value: signSessionToken({ uid: "alice", email: "a@example.org", displayName: "A" }) });
  records.set("profiles/alice", { display_name: "A" });
  records.set("squads/s", { name: "OS", subject: context.subject });
  records.set("squad_members/s_alice", { role: "owner" });
  records.set("topics/a", { squad_id: "s", title: "Threads", status: "weak" });
  records.set("topics/b", { squad_id: "s", title: "Deadlock", status: "solid" });
  records.set("documents/book", { squad_id: "s", processing_status: "processed", file_name: "OS.pdf" });
  records.set("document_chunks/ch", {
    squad_id: "s", topic_id: "b", document_id: "book", content: quote, page_number: 4,
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it("routes combined needs locally and falls back to structured classification with Coach guaranteed", async () => {
  expect(await routeCopilotAgents("Explain with practice questions and videos"))
    .toEqual(["coach", "paper", "explainer", "resource"]);
  expect(generate).not.toHaveBeenCalled();
  generate.mockResolvedValueOnce({ agents: ["resource", "resource"] }).mockRejectedValueOnce(new Error());
  expect(await routeCopilotAgents("additional reading")).toEqual(["coach", "resource"]);
  expect(generate.mock.calls[0]![0].schema).toBe(ClassificationSchema);
  expect(await routeCopilotAgents("help")).toEqual(["coach"]);
});

it("rejects identity overrides, invalid dates, paths, hours and long summaries", () => {
  for (const input of [{ userId: "bob" }, { examDate: "2026-02-30" }, { topicIds: ["../s"] },
    { hoursAvailable: 0 }, { hoursAvailable: 25 }, { prompt: "  " }]) {
    expect(CopilotRequestSchema.safeParse({ prompt: "test", ...input }).success).toBe(false);
  }
  const card = { agent: "coach", title: "Focus", summary: "x".repeat(280), status: "ready", details: null, sources: [] };
  expect(CopilotResponseSchema.safeParse({ focus: [], cards: [card] }).success).toBe(true);
  card.summary += "x";
  expect(CopilotResponseSchema.safeParse({ focus: [], cards: [card] }).success).toBe(false);
});

it("prioritizes only personal revealed misses and stays within the exam budget", async () => {
  const submission = { user_id: "alice", squad_id: "s", question_stage: "original", selected_option_id: "A" };
  for (const id of ["1", "2", "3", "4"]) {
    records.set("submissions/" + id, { ...submission, round_id: id, user_id: id === "4" ? "bob" : "alice" });
    records.set("quiz_rounds/" + id, {
      squad_id: "s", topic_id: Number(id) <= 2 ? "b" : "a", original_question_id: id,
      state: id === "3" ? "locked" : "revealed",
    });
    records.set("question_keys/" + id, { correct_option_id: "B" });
  }
  records.set("topics/c", { squad_id: "s", title: "Paging" });
  records.set("topics/d", { squad_id: "s", title: "Scheduling" });
  records.set("topic_claims/a_alice", { squad_id: "s", user_id: "alice", topic_id: "a", status: "unprepared" });
  const plan = await ask("plan for tomorrow, 4 hours, Threads");
  expect(plan.focus).toHaveLength(3);
  expect(plan.focus[0]).toMatchObject({ title: "Deadlock", reason: "You missed 2 of 2 revealed questions." });
  expect(plan.focus.reduce((sum, item) => sum + parseInt(item.action), 0)).toBe(240);
  expect(parseInt(plan.focus[0]!.action)).toBeGreaterThan(parseInt(plan.focus[1]!.action));
  expect(reads).not.toContain("question_keys/3");
  expect(reads).not.toContain("quiz_rounds/4");
  expect(generate).not.toHaveBeenCalled();
  const scoped = await orchestrateCopilot(context, { prompt: "plan", topicIds: ["a"], hoursAvailable: 0.25 });
  expect(scoped.focus).toMatchObject([{ title: "Threads", action: expect.stringContaining("15 min") }]);
});

it("includes the two-day boundary and ignores past exams", () => {
  const now = Date.parse("2026-06-01T10:00:00Z");
  for (const [date, urgent] of [["2026-06-03", true], ["2026-06-04", false], ["2026-05-31", false]] as const) {
    expect(studyWindow({ prompt: "plan", examDate: date }, null, now).urgent).toBe(urgent);
  }
});

it("keeps keys private, flags disagreement and discards invented paper pages", async () => {
  generate.mockResolvedValueOnce({ original: mcq, twin: { ...mcq, sourcePage: 99 } })
    .mockResolvedValueOnce({ ...agreement, selectedOptionId: "C" });
  const result = await orchestrateCopilot(context, { prompt: "practice paper", topicIds: ["b"] });
  expect(result.cards[1]).toMatchObject({
    title: "Practice paper from your materials", status: "needs_review",
    details: [{ status: "needs_review", source: { documentId: "book", pageNumber: 4 } }],
  });
  const keys = [...records].filter(([path]) => path.startsWith("question_keys/"));
  expect(keys).toHaveLength(1);
  expect(keys[0]![1]).toMatchObject({ correct_option_id: "B" });
  expect(JSON.stringify(result)).not.toMatch(/correctOption|correct_option|private|misconception|reasoning/);
  expect(generate.mock.calls[1]![0].prompt).not.toContain("private");
});

it("weights practice toward the student's weak topic and verifies every item", async () => {
  records.set("topic_claims/b_alice", { user_id: "alice", squad_id: "s", topic_id: "b", status: "unprepared" });
  records.set("document_chunks/other", { ...records.get("document_chunks/ch"), topic_id: "a", content: quote + " Threads" });
  generate.mockImplementation(({ schema }) => {
    if (schema === GeneratedQuestionPairSchema) return { original: mcq, twin: { ...mcq, questionText: "Another scenario about deadlocks?" } };
    expect(schema).toBe(IndependentVerificationSchema);
    return Promise.resolve(agreement);
  });
  const result = await ask("practice");
  expect(result.cards[1]?.details).toHaveLength(3);
  expect([...records].filter(([path, row]) => path.startsWith("practice_questions/") && row.topic_id === "b")).toHaveLength(2);
  expect(generate).toHaveBeenCalledTimes(5);
});

it("grounds short explanations and clearly labels a general fallback", async () => {
  generate.mockResolvedValue({ explanation, sufficientSources: true, sourceIndexes: [1] });
  const result = await ask("Explain deadlock");
  expect(generate.mock.calls[0]![0].schema).toBe(ExplanationResultSchema);
  expect(result.cards[1]).toMatchObject({ sources: [{ fileName: "OS.pdf", pageNumber: 4 }], details: explanation });
  vi.stubEnv("YOUTUBE_API_KEY", "");
  records.clear();
  const general = await ask("Explain deadlock");
  expect(general.cards[1]).toMatchObject({ title: "General explanation, not from your materials", sources: [], details: explanation });
  expect(general.cards[1]?.summary).toContain("No matching sources");
});

it("isolates a timed-out explainer and streams independent progress", async () => {
  vi.useFakeTimers();
  generate.mockImplementation(() => new Promise(() => {}));
  const progress: CopilotResponse[] = [];
  const pending = orchestrateCopilot(context, { prompt: "Explain deadlock and find videos" }, value => progress.push(value));
  await vi.advanceTimersByTimeAsync(25_001);
  expect(progress.some(p => p.cards[0]?.status === "ready" && p.cards[1]?.status === "loading")).toBe(true);
  expect((await pending).cards.map(c => c.status)).toEqual(["ready", "error", "ready"]);
  expect(generate.mock.calls[0]![0].signal.aborted).toBe(true);
});

it("checks session and membership before validation, cache and generation", async () => {
  cookie.mockReturnValueOnce(undefined);
  expect((await post({})).status).toBe(401);
  records.delete("squad_members/s_alice");
  expect((await post({ prompt: "plan" })).status).toBe(403);
  records.set("squad_members/s_alice", { role: "member" });
  expect((await post({ prompt: "" })).status).toBe(400);
  expect(generate).not.toHaveBeenCalled();
  expect(reads).not.toContain("copilot_usage/alice");
});

it("serves the same validated response as JSON and streamed snapshots", async () => {
  vi.useFakeTimers({ now: 10_000 });
  const body = { prompt: "plan and resources" };
  const stream = await post(body, true);
  const snapshots = (await stream.text()).trim().split("\n").map(line => CopilotResponseSchema.parse(JSON.parse(line)));
  expect(snapshots[0]?.cards.every(c => c.status === "loading")).toBe(true);
  expect(snapshots.at(-1)?.cards[1]?.details).toMatchObject([{
    topic: "Operating Systems", videos: [], searchLink: { title: "Search on YouTube" },
  }]);
  expect(await (await post(body)).json()).toEqual(snapshots.at(-1));
  expect(records.get("copilot_usage/alice")?.count).toBe(1);
  records.delete("squad_members/s_alice");
  expect((await post(body)).status).toBe(403);
});

it("coalesces requests, partitions by user and squad, expires at ten minutes and enforces a daily cap", async () => {
  vi.useFakeTimers({ now: 0 });
  const run = vi.fn(async () => ({ focus: [], cards: [] }));
  const cached = (user = "u", squad = "s") => cachedCopilot(user, squad, { prompt: "plan" }, null, run);
  await Promise.all([cached(), cached(), cached("v"), cached("u", "other")]);
  expect(run).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(599_999);
  await cached();
  expect(run).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1);
  await cached();
  expect(run).toHaveBeenCalledTimes(4);
  records.set("copilot_usage/alice", { day: "1970-01-01", count: COPILOT_DAILY_CAP });
  expect((await post({ prompt: "plan at cap" }, true)).status).toBe(429);
  await vi.advanceTimersByTimeAsync(86_400_000);
  expect((await post({ prompt: "plan at cap" })).status).toBe(200);
});

it("offers Personal space, upload and privacy controls and keeps details collapsed", async () => {
  expect(renderToStaticMarkup(createElement(StudyCopilot, { squads: [] }))).toContain("Create Personal space");
  const html = renderToStaticMarkup(createElement(StudyCopilot, { squads: [{ id: "s", name: "OS", exam_date: null }] }));
  expect(html).toContain("/squads/s/materials");
  expect(html).toContain("only your own answers");
  const results = renderToStaticMarkup(createElement(CopilotResults, { result: await ask("plan") }));
  expect(results).toContain("More details");
  expect(results).not.toMatch(/<details[^>]* open/);
});

it("supports exam tomorrow in a new space with an untagged PDF and no syllabus", async () => {
  records.delete("topics/a");
  records.delete("topics/b");
  records.set("document_chunks/ch", { ...records.get("document_chunks/ch"), topic_id: null });
  generate.mockResolvedValueOnce({ original: mcq, twin: { ...mcq, sourcePage: 99 } })
    .mockRejectedValueOnce(new Error("Verifier down"));
  const result = await ask("exam tomorrow, 4 hours, Operating Systems");
  expect(result.cards[0]?.summary).toContain("Exam tomorrow");
  expect(result.focus.reduce((sum, item) => sum + parseInt(item.action), 0)).toBe(240);
  expect(result.cards[1]).toMatchObject({ status: "needs_review", details: [{ status: "needs_review" }] });
});

it("does not return an invented citation or leak a failed provider message", async () => {
  generate.mockResolvedValueOnce({ explanation, sufficientSources: true, sourceIndexes: [42] })
    .mockRejectedValueOnce(new Error("private diagnostic"));
  const result = await ask("Explain deadlock");
  expect(result.cards[0]?.status).toBe("ready");
  expect(result.cards[1]).toMatchObject({ status: "error", sources: [], details: null });
  expect(JSON.stringify(result)).not.toContain("private diagnostic");
});

it("does not use a foreign topic to generate practice", async () => {
  records.set("topics/foreign", { title: "Botany", squad_id: "other" });
  const result = await orchestrateCopilot(context, { prompt: "practice", topicIds: ["foreign"] });
  expect(result.cards[1]).toMatchObject({ status: "empty", details: [] });
  expect(generate).not.toHaveBeenCalled();
});
