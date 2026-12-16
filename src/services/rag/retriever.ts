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

export function extractKeywords(query: string): string[] {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 10);
}

/**
 * Retrieves topic- and keyword-matched document chunks strictly scoped to `squadId`.
 */
export async function retrieveStudyChunks(params: {
  squadId: string;
  topicId?: string | null;
  query: string;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const db = getAdminDb();
  const limit = params.limit ?? 6;
  const keywords = extractKeywords(params.query);

  const docsSnap = await db
    .collection("documents")
    .where("squad_id", "==", params.squadId)
    .where("processing_status", "==", "processed")
    .get();

  if (docsSnap.empty) {
    return [];
  }

  const docNameMap = new Map<string, string>();
  const processedDocIds = new Set<string>();
  docsSnap.docs.forEach((d) => {
    docNameMap.set(d.id, (d.data().file_name as string) ?? "Study Material");
    processedDocIds.add(d.id);
  });

  const chunksSnap = await db
    .collection("document_chunks")
    .where("squad_id", "==", params.squadId)
    .limit(200)
    .get();

  if (chunksSnap.empty) {
    return [];
  }

  const scored: RetrievedChunk[] = [];

  for (const doc of chunksSnap.docs) {
    const chunk = doc.data();
    const docId = chunk.document_id as string;
    if (!processedDocIds.has(docId)) continue;

    const chunkTopicId = (chunk.topic_id as string | null) ?? null;
    if (params.topicId && chunkTopicId && chunkTopicId !== params.topicId) {
      continue;
    }

    const content = chunk.content as string;
    const lower = content.toLowerCase();
    let score = 0;

    if (params.topicId && chunkTopicId === params.topicId) {
      score += 4;
    }

    for (const kw of keywords) {
      if (lower.includes(kw)) {
        score += 3;
        const occurrences = lower.split(kw).length - 1;
        score += Math.min(occurrences - 1, 3);
      }
    }

    scored.push({
      id: doc.id,
      documentId: docId,
      fileName: docNameMap.get(docId) ?? "Study Material",
      topicId: chunkTopicId,
      pageNumber: chunk.page_number as number,
      content,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);

  const matched =
    keywords.length > 0 ? scored.filter((c) => c.score > 0) : scored;

  return (matched.length > 0 ? matched : scored.slice(0, 3)).slice(0, limit);
}

export function formatDelimitedSources(chunks: readonly RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return "NO_UPLOADED_SOURCES_AVAILABLE";
  }

  return chunks
    .map(
      (c, idx) =>
        `<UNTRUSTED_STUDY_SOURCE index="${idx + 1}" document_id="${c.documentId}" file_name="${c.fileName}" page="${c.pageNumber}" chunk_id="${c.id}">\n${c.content}\n</UNTRUSTED_STUDY_SOURCE>`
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
