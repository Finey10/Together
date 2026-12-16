import { afterEach, expect, it, vi } from "vitest";
import { retrieveStudyChunks } from "@/services/rag/retriever";
import { runKnowledgeResearch } from "@/ai/workflows/knowledge/research";
import { prepareVerifiedQuestionPair } from "@/ai/orchestrator/bloom";

const { generatePairMock } = vi.hoisted(() => ({
  generatePairMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({ getAdminDb: () => ({ collection }) }));
vi.mock("@/ai/workflows/assessment/generator", () => ({
  generateQuestionPairFromSources: generatePairMock,
}));

const squadId = "s";
const topicId = "t";
const document = { squad_id: squadId, processing_status: "processed" };
function chunk(content: string, page = 1, document_id = "book", topic_id: string | null = topicId) {
  return { document_id, topic_id, squad_id: squadId, content, page_number: page };
}
const rows: Record<string, Record<string, unknown>[]> = {
  documents: [
    { ...document, id: "book" }, { ...document, id: "notes" },
    { ...document, id: "pending", processing_status: "processing" },
    { ...document, id: "other", squad_id: "elsewhere" },
  ],
  document_chunks: [
    ...Array.from({ length: 200 }, (_, i) => chunk("common material", i + 1)),
    chunk("photosynthesis", 201), chunk("common unusual", 202),
    chunk("common common", 203), chunk("common", 204),
    chunk("common " + "material ".repeat(50), 205),
    chunk("photosynthesis photosynthesis", 1, "notes"),
    chunk("untagged", 2, "notes", null), chunk("unrelated", 3, "notes", "different"),
    chunk("excluded", 1, "pending"), chunk("excluded", 2, "other"),
    { ...chunk("excluded"), squad_id: "elsewhere" },
  ],
};

let currentTopicTitle = "absent";
function collection(name: string) {
  let data = rows[name] ?? [];
  return {
    doc: () => ({ get: () => ({ exists: true, data: () => ({ squad_id: squadId, title: currentTopicTitle }) }) }),
    where(field: string, op: string, value: string) {
      expect(op).toBe("==");
      data = data.filter(row => row[field] === value);
      return this;
    },
    get: () => ({ docs: data.map((row, i) => ({ id: row.id ?? String(i), data: () => row })) }),
  };
}

afterEach(() => {
  currentTopicTitle = "absent";
  generatePairMock.mockReset();
});

const scope = { squadId, topicId };

it("scores chunks beyond 200 and ranks across processed documents before limiting", async () => {
  const params = { ...scope, query: "photosynthesis" };
  const hits = await retrieveStudyChunks(params);
  expect(hits.map(c => c.pageNumber)).toEqual([1, 201]);
  expect(await retrieveStudyChunks({ ...params, limit: 1 })).toEqual([hits[0]]);
  expect(await retrieveStudyChunks({ ...scope, query: "excluded" })).toEqual([]);
});

it("uses BM25 rarity, term frequency and length normalization", async () => {
  const hits = await retrieveStudyChunks({ ...scope, query: "common unusual", limit: 300 });
  expect(hits[0]?.pageNumber).toBe(202);
  const score = (page: number) => hits.find(c => c.pageNumber === page)!.score;
  expect(score(203)).toBeGreaterThan(score(1));
  expect(score(204)).toBeGreaterThan(score(205));
});

it("excludes null and other topics only when a topic is specified", async () => {
  const query = "untagged unrelated";
  expect(await retrieveStudyChunks({ ...scope, query })).toEqual([]);
  expect(await retrieveStudyChunks({ squadId, query })).toHaveLength(2);
});

it.each(["absent", "the and how", "photo"])("reports no evidence for %s", async query => {
  expect(await runKnowledgeResearch({ ...scope, query })).toMatchObject({
    chunks: [], hasEvidence: false, sourceReferences: [],
  });
});

it("reports insufficient sources without calling Gemini for a missing match", async () => {
  await expect(prepareVerifiedQuestionPair({ ...scope, userId: "u", difficulty: "easy" }))
    .resolves.toMatchObject({ verified: false, attempts: 0, failureReason: expect.stringContaining("Insufficient sources") });
});

it("falls back to squad-wide untagged notes when no topic-tagged chunks match", async () => {
  currentTopicTitle = "untagged";
  generatePairMock.mockRejectedValueOnce(new Error("AI_REACHED"));

  await expect(
    prepareVerifiedQuestionPair({ ...scope, userId: "u", difficulty: "easy" })
  ).rejects.toThrow("AI_REACHED");

  expect(generatePairMock).toHaveBeenCalledWith(
    expect.objectContaining({
      chunks: [expect.objectContaining({ topicId: null, pageNumber: 2 })],
    })
  );
});
