import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resourceAgent, resourceTopics } from "@/ai/workflows/learning-coach/resources";
import { CopilotRequestSchema, TopicResourcesSchema, type TopicResources } from "@/ai/schemas/copilot";
import { CopilotResults } from "@/components/dashboard/StudyCopilot";
import { YOUTUBE_DAILY_BUDGET } from "@/services/copilot/youtube-cache";
import type { VideoCandidate } from "@/services/copilot/youtube";

const { generate, search, videos, makeClient } = vi.hoisted(() => {
  const search = vi.fn();
  const videos = vi.fn();
  return { generate: vi.fn(), search, videos, makeClient: vi.fn(() => ({ search, videos })) };
});
vi.mock("@/services/copilot/youtube", async importOriginal => ({
  ...await importOriginal<typeof import("@/services/copilot/youtube")>(),
  youtubeClient: makeClient,
}));
vi.mock("@/ai/providers/gemini-provider", () => ({
  getAIProvider: () => ({ isConfigured: () => true, generateStructured: generate }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const store = new Map<string, Record<string, unknown>>();
function doc(path: string) {
  return {
    get: () => ({ data: () => store.get(path) }),
    set: (row: Record<string, unknown>) => store.set(path, row),
  };
}
type Ref = ReturnType<typeof doc>;
const tx = {
  get: (ref: Ref) => ref.get(),
  set: (ref: Ref, row: Record<string, unknown>) => ref.set(row),
};
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({
    collection: (name: string) => ({ doc: (id: string) => doc(name + "/" + id) }),
    runTransaction: (fn: (transaction: typeof tx) => unknown) => fn(tx),
  }),
}));

const ids = ["abcdefghij1", "abcdefghij2", "abcdefghij3", "abcdefghij4"];
const unknown = "abcdefghij5";
function candidate(id: string): VideoCandidate {
  return {
    id, title: "Study " + id, channel: "Revision Club", duration: "7:12",
    description: "A short lesson", views: 345,
    thumbnail: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg",
  };
}
const day = "youtube_usage/2026-06-01";
const input = { prompt: "videos", topicTitles: ["Federalism"], language: "Hindi", examContext: "UPSC" };
const run = (request = input) => resourceAgent.search(request, new AbortController().signal);
function render(details: TopicResources[]) {
  return renderToStaticMarkup(createElement(CopilotResults, { result: {
    focus: [], cards: [{ agent: "resource", title: "Videos", sources: [], status: "ready", summary: "Study resources", details }],
  } }));
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-06-01T14:00:00Z") });
  vi.stubEnv("YOUTUBE_API_KEY", "server-secret");
  store.clear();
  vi.clearAllMocks();
  search.mockResolvedValue(ids);
  videos.mockResolvedValue([unknown, ...ids].reverse().map(candidate));
  generate.mockResolvedValue({ videoIds: ids.slice(1).reverse() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("looks up each distinct topic, includes language and exam, and returns three API-backed links", async () => {
  expect(CopilotRequestSchema.safeParse({ prompt: "videos", examContext: "B.Tech semester exam" }).success).toBe(true);
  const result = await run({ ...input, topicTitles: ["Federalism", "Parliament", " federalism "] });
  expect(search).toHaveBeenCalledTimes(2);
  expect(search).toHaveBeenCalledWith("federalism upsc hindi", "hi", expect.any(AbortSignal));
  expect(videos).toHaveBeenCalledWith(ids, expect.any(AbortSignal));
  for (const group of result) {
    expect(TopicResourcesSchema.parse(group).videos.map(v => v.videoId)).toEqual(ids.slice(1).reverse());
    for (const v of group.videos) {
      expect(v.whyItHelps.length).toBeLessThanOrEqual(140);
      expect(v.url).toBe("https://www.youtube.com/watch?v=" + v.videoId);
    }
  }
  const prompt = JSON.parse(generate.mock.calls[0]![0].prompt);
  expect(prompt.candidates).toHaveLength(4);
  expect(prompt.candidates[0]).toEqual({
    id: ids[0], title: "Study " + ids[0], channel: "Revision Club", duration: "7:12", description: "A short lesson",
  });
  expect(JSON.stringify(result)).not.toMatch(/server-secret|A short lesson/);
  const html = render(result);
  expect(decodeURIComponent(html)).toContain(candidate(ids[3]!).thumbnail);
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).not.toMatch(/autoplay|<iframe|<video/i);
});

it.each([
  ["hallucinated ID", { videoIds: [ids[3], unknown, ids[1]] }],
  ["duplicate ID", { videoIds: [ids[3], ids[3], ids[1]] }],
  ["extra URL", { videoIds: ids.slice(1), url: "https://example.org" }],
] as const)("rejects the entire Gemini ranking for a %s", async (_, ranking) => {
  generate.mockResolvedValueOnce(ranking);
  const [result] = await run();
  expect(generate.mock.calls[0]![0].schema.safeParse(ranking).success).toBe(false);
  expect(result?.videos.map(video => video.videoId)).toEqual(ids.slice(0, 3));
  expect(JSON.stringify(result)).not.toContain("example.org");
});

it("reuses a normalized Firestore cache hit for 24 hours even after quota exhaustion", async () => {
  await run({ ...input, topicTitles: ["Indian  Polity"] });
  expect(store.get(day)?.spent).toBe(101);
  store.set(day, { spent: YOUTUBE_DAILY_BUDGET });
  const hit = await run({ ...input, topicTitles: ["Indian Polity"] });
  expect(hit[0]?.videos).toHaveLength(3);
  expect(store.get(day)?.spent).toBe(YOUTUBE_DAILY_BUDGET);
  vi.advanceTimersByTime(24 * 60 * 60_000 - 1);
  const cached = await run({ ...input, topicTitles: ["  INDIAN Polity  "] });
  expect(cached[0]?.videos).toHaveLength(3);
  expect(search).toHaveBeenCalledTimes(1);
  expect(generate).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  await run({ ...input, topicTitles: ["indian polity"] });
  expect(search).toHaveBeenCalledTimes(2);
  await run({ ...input, topicTitles: ["indian polity"], language: "English" });
  expect(search).toHaveBeenCalledTimes(3);
});

it("shows a plain YouTube search link without a key or enough quota", async () => {
  vi.stubEnv("YOUTUBE_API_KEY", "");
  const result = await run();
  expect(makeClient).not.toHaveBeenCalled();
  expect(store.size).toBe(0);
  expect(render(result)).toContain("Search on YouTube");
  expect(render(result)).not.toMatch(/<img|<details/);
  expect(result[0]?.searchLink?.url).toBe("https://www.youtube.com/results?search_query=federalism%20upsc%20hindi");
  vi.stubEnv("YOUTUBE_API_KEY", "server-secret");
  store.set(day, { spent: YOUTUBE_DAILY_BUDGET - 100 });
  expect(await run()).toEqual(result);
  expect(search).not.toHaveBeenCalled();
  expect(videos).not.toHaveBeenCalled();
});

it("stops spending after YouTube reports exhaustion and resets at Pacific midnight", async () => {
  const { YouTubeQuotaError } = await import("@/services/copilot/youtube");
  videos.mockRejectedValueOnce(new YouTubeQuotaError());
  expect((await run())[0]?.searchLink).toBeDefined();
  expect(store.get(day)?.spent).toBe(YOUTUBE_DAILY_BUDGET);
  vi.setSystemTime(new Date("2026-06-02T06:59:59Z"));
  await run();
  expect(search).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1000);
  expect((await run())[0]?.videos).toHaveLength(3);
});

it("keeps other topics available on partial failure and skips metadata for empty search", async () => {
  search.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("offline"));
  const groups = await run({ ...input, topicTitles: ["One", "Two", "Three"] });
  expect(groups.map(group => group.videos.length)).toEqual([0, 0, 3]);
  expect(videos).toHaveBeenCalledTimes(1);
});

it("resolves selected syllabus titles and falls back to free-form subjects", () => {
  expect(resourceTopics({ prompt: "videos", topicIds: ["t"] }, [{ title: "Paging" }], "OS")).toEqual(["Paging"]);
  expect(resourceTopics({ prompt: "videos for Scheduling and Deadlocks" },
    [{ title: "OS" }, { title: "Scheduling" }], "OS")).toEqual(["Scheduling", "Deadlocks"]);
  expect(resourceTopics({ prompt: "videos for Data Structures and Algorithms" },
    [{ title: "Data Structures and Algorithms" }], "OS")).toEqual(["Data Structures and Algorithms"]);
  expect(resourceTopics({ prompt: "videos", topicIds: ["unknown"] }, [], "OS")).toEqual([]);
});

it("calls search.list then videos.list with a server header and validates the metadata", async () => {
  const { youtubeClient, YouTubeQuotaError } = await vi.importActual<typeof import("@/services/copilot/youtube")>("@/services/copilot/youtube");
  const id = ids[0]!;
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ items: [{ id: { videoId: id } }, { id: { videoId: "../fake" } }] }))
    .mockResolvedValueOnce(Response.json({ items: [{
      id, contentDetails: { duration: "PT1H2M3S" }, statistics: { viewCount: "42" },
      snippet: { title: "Topic", channelTitle: "School", thumbnails: { medium: { url: candidate(id).thumbnail } } },
    }] }))
    .mockResolvedValueOnce(Response.json({ error: { errors: [{ reason: "quotaExceeded" }] } }, { status: 403 }));
  vi.stubGlobal("fetch", request);
  const client = youtubeClient("test-key");
  const signal = new AbortController().signal;
  const found = await client.search("B.Tech semester exam", "en", signal);
  expect(found).toEqual([id]);
  const metadata = await client.videos(found, signal);
  expect(metadata).toMatchObject([{ id, duration: "1:02:03", views: 42 }]);
  const [url, init] = request.mock.calls[0]!;
  expect(url.pathname).toBe("/youtube/v3/search");
  expect(url.searchParams.get("relevanceLanguage")).toBe("en");
  expect(url.href).not.toContain("test-key");
  expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
  const details = request.mock.calls[1]![0];
  expect(details.pathname).toBe("/youtube/v3/videos");
  expect(details.searchParams.get("part")).toContain("contentDetails,statistics");
  expect(details.searchParams.get("id")).toBe(id);
  await expect(client.search("another topic", "hi", signal)).rejects.toBeInstanceOf(YouTubeQuotaError);
});
