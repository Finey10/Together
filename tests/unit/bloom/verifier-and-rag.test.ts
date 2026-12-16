import { describe, expect, it } from "vitest";
import { deterministicCitationCheck } from "@/ai/workflows/verification/verifier";
import { routeBloomIntent } from "@/ai/orchestrator/bloom";
import { splitPageIntoChunks } from "@/services/documents/pdf-ingestion";
import { extractKeywords } from "@/services/rag/retriever";
import type { SingleGeneratedMCQ } from "@/ai/schemas/bloom-schemas";
import type { RetrievedChunk } from "@/services/rag/retriever";

const SAMPLE_CHUNK: RetrievedChunk = {
  id: "chunk-1",
  documentId: "doc-os-1",
  fileName: "OS_Deadlocks_Notes.pdf",
  topicId: "topic-1",
  pageNumber: 4,
  content:
    "A deadlock situation can arise if four Coffman conditions hold simultaneously in a system: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Breaking Hold and Wait requires ensuring that whenever a process requests a resource, it does not hold any other resources.",
  score: 10,
};

function makeMcq(overrides?: Partial<SingleGeneratedMCQ>): SingleGeneratedMCQ {
  return {
    questionText:
      "Which Coffman condition is prevented when processes must release all held resources before requesting new ones?",
    options: [
      { id: "A", text: "Mutual Exclusion", misconceptionTag: "Confuses exclusivity" },
      { id: "B", text: "Hold and Wait", misconceptionTag: "Correct concept" },
      { id: "C", text: "No Preemption", misconceptionTag: "Confuses preemption" },
      { id: "D", text: "Starvation", misconceptionTag: "Not a Coffman condition" },
    ],
    correctOptionId: "B",
    explanation:
      "Breaking Hold and Wait ensures a process does not hold resources while waiting for additional ones.",
    sourceDocumentId: "doc-os-1",
    sourcePage: 4,
    sourceQuote:
      "whenever a process requests a resource, it does not hold any other resources",
    ...overrides,
  };
}

describe("Bloom deterministic citation & RAG checks", () => {
  it("passes when documentId, pageNumber, options, and quote match retrieved chunk", () => {
    const res = deterministicCitationCheck(makeMcq(), [SAMPLE_CHUNK]);
    expect(res.ok).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.matchedChunk?.id).toBe("chunk-1");
  });

  it("rejects fabricated page numbers or missing document IDs", () => {
    const res = deterministicCitationCheck(
      makeMcq({ sourcePage: 99 }),
      [SAMPLE_CHUNK]
    );
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("not found");
  });

  it("rejects fabricated source quotes not present on cited page", () => {
    const res = deterministicCitationCheck(
      makeMcq({
        sourceQuote:
          "Banker's algorithm always uses preemptive round-robin quantum scheduling",
      }),
      [SAMPLE_CHUNK]
    );
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("not found verbatim");
  });

  it("rejects duplicate options", () => {
    const mcq = makeMcq();
    mcq.options[2]!.text = "Hold and Wait";
    const res = deterministicCitationCheck(mcq, [SAMPLE_CHUNK]);
    expect(res.ok).toBe(false);
  });

  it("splits long PDF page text into overlapping chunks without losing text", () => {
    const longPage = Array.from(
      { length: 60 },
      (_, i) => `Sentence ${i} discusses deadlock avoidance and safe states.`
    ).join(" ");
    const chunks = splitPageIntoChunks(longPage, 400, 80);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0]).toContain("Sentence 0");
    expect(chunks[chunks.length - 1]).toContain("Sentence 59");
  });

  it("extracts meaningful keywords and strips stop words", () => {
    const kw = extractKeywords(
      "Explain why Hold and Wait causes Deadlocks in Operating Systems?"
    );
    expect(kw).toContain("hold");
    expect(kw).toContain("wait");
    expect(kw).toContain("deadlocks");
    expect(kw).not.toContain("and");
    expect(kw).not.toContain("explain");
  });

  it("routes Bloom intents deterministically", () => {
    expect(routeBloomIntent("Draft a resolution note for deadlocks")).toBe(
      "propose_resolution"
    );
    expect(routeBloomIntent("What should we study next?")).toBe(
      "recommend_topic"
    );
    expect(routeBloomIntent("Why did we have a FaultLine misconception?")).toBe(
      "explain_misconception"
    );
    expect(routeBloomIntent("Summarize Coffman conditions from page 4")).toBe(
      "research"
    );
  });
});
