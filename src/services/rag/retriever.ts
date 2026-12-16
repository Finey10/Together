import { getAdminDb } from "@/lib/firebase/admin";
import type { SourceReference } from "@/types/domain";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  fileName: string;
  topicId: string | null;
  pageNumber: number;
  content: string;
  score: number;
}

const STOP_WORDS = new Set([
  "the",
  "is",
  "at",
  "which",
  "on",
  "and",
  "a",
  "an",
  "in",
  "of",
  "to",
  "for",
  "with",
  "by",
  "from",
  "about",
  "what",
  "how",
  "why",
  "when",
  "does",
  "do",
  "are",
  "can",
  "this",
  "that",
  "these",
  "those",
  "explain",
  "question",
  "topic",
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

export function extractKeywords(query: string): string[] {
  const words = tokenize(query).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words));
}

const K1 = 1.2;
const B = 0.75;

export async function retrieveStudyChunks(params: {
  squadId: string;
  topicId?: string | null;
  topicIds?: readonly string[];
  allowSample?: boolean;
  query: string;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const keywords = new Set(extractKeywords(params.query));
  if (!keywords.size && !params.allowSample) return [];

  const db = getAdminDb();
  const docsSnap = await db
    .collection("documents")
    .where("squad_id", "==", params.squadId)
    .where("processing_status", "==", "processed")
    .get();

  // BM25 treats each eligible chunk as a document, including zero-hit chunks
  // in the corpus statistics. Only retain text for candidates with hits.
  let chunkCount = 0;
  let totalLength = 0;
  const documentFrequency = new Map<string, number>();
  const matches: {
    chunk: Omit<RetrievedChunk, "score">;
    length: number;
    frequencies: Map<string, number>;
  }[] = [];

  for (const document of docsSnap.docs) {
    let query = db.collection("document_chunks")
      .where("squad_id", "==", params.squadId)
      .where("document_id", "==", document.id);
    if (params.topicId != null) {
      query = query.where("topic_id", "==", params.topicId);
    }
    const snapshot = await query.get();
    const fileName = (document.data().file_name as string) ?? "Study Material";
    for (const doc of snapshot.docs) {
      const data = doc.data();
      if (params.topicIds?.length && !params.topicIds.includes(data.topic_id)) continue;
      const content = data.content as string;
      const tokens = tokenize(content);
      chunkCount++;
      totalLength += tokens.length;
      const frequencies = new Map<string, number>();
      for (const token of tokens) {
        if (keywords.has(token)) {
          frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
        }
      }
      // Broad practice requests may use a bounded sample when no query terms match.
      if (!frequencies.size && (!params.allowSample || matches.length >= (params.limit ?? 6))) continue;
      for (const term of frequencies.keys()) {
        documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
      }
      matches.push({
        chunk: {
          id: doc.id,
          documentId: document.id,
          fileName,
          topicId: data.topic_id ?? null,
          pageNumber: data.page_number,
          content,
        },
        length: tokens.length,
        frequencies,
      });
    }
  }

  if (!matches.length) return [];
  const averageLength = totalLength / chunkCount;
  const scored = matches.map(({ chunk, length, frequencies }) => {
    const norm = K1 * (1 - B + B * length / averageLength);
    let score = 0;
    for (const [term, tf] of frequencies) {
      const df = documentFrequency.get(term)!;
      const idf = Math.log1p((chunkCount - df + 0.5) / (df + 0.5));
      score += idf * (tf * (K1 + 1)) / (tf + norm);
    }
    return { ...chunk, score };
  });
  const hits = scored.some(c => c.score > 0) ? scored.filter(c => c.score > 0) : scored;
  hits.sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);
  return hits.slice(0, params.limit ?? 6);
}

function escapeSource(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function formatDelimitedSources(chunks: readonly RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return "NO_UPLOADED_SOURCES_AVAILABLE";
  }

  return chunks
    .map(
      (c, idx) =>
        `<UNTRUSTED_STUDY_SOURCE index="${idx + 1}" document_id="${escapeSource(c.documentId)}" file_name="${escapeSource(c.fileName)}" page="${c.pageNumber}" chunk_id="${escapeSource(c.id)}">\n${escapeSource(c.content)}\n</UNTRUSTED_STUDY_SOURCE>`
    )
    .join("\n\n");
}

export function chunksToSourceReferences(
  chunks: readonly RetrievedChunk[]
): SourceReference[] {
  return chunks.map((c) => ({
    documentId: c.documentId,
    fileName: c.fileName,
    pageNumber: c.pageNumber,
    chunkId: c.id,
    excerpt: c.content.slice(0, 220) + (c.content.length > 220 ? "..." : ""),
  }));
}
