import { getAdminDb } from "@/lib/firebase/admin";
import { recordStudyActivity } from "@/services/squads/squad-service";

export interface ExtractedPageText {
  pageNumber: number;
  text: string;
}

const MAX_CHUNK_CHARS = 950;
const CHUNK_OVERLAP_CHARS = 150;
const MIN_READABLE_CHARS = 40;

export function splitPageIntoChunks(
  pageText: string,
  maxChars = MAX_CHUNK_CHARS,
  overlap = CHUNK_OVERLAP_CHARS
): string[] {
  const normalized = pageText.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const lastSpace = normalized.lastIndexOf(" ", end);
      if (lastSpace > start + maxChars * 0.5) {
        end = lastSpace;
      }
    }
    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push(slice);
    }
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

export async function extractPdfPages(
  buffer: Uint8Array
): Promise<{ pages: ExtractedPageText[]; totalPages: number }> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(buffer);
  const { totalPages, text } = await extractText(pdf, { mergePages: false });

  const pageStrings = Array.isArray(text) ? text : [String(text ?? "")];
  const pages: ExtractedPageText[] = pageStrings.map((raw, idx) => ({
    pageNumber: idx + 1,
    text: raw.replace(/\u0000/g, "").trim(),
  }));

  const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
  if (totalChars < MIN_READABLE_CHARS) {
    throw new Error(
      "This PDF appears to be scanned or image-only (no extractable text found). Please upload a text-based PDF."
    );
  }

  return { pages, totalPages };
}

export async function processAndStorePdfDocument(params: {
  documentId: string;
  squadId: string;
  topicId: string | null;
  uploadedBy: string;
  fileName: string;
  fileBuffer: Uint8Array;
}) {
  const db = getAdminDb();
  const docRef = db.collection("documents").doc(params.documentId);

  await docRef.update({ processing_status: "processing", error_message: null });

  try {
    const { pages, totalPages } = await extractPdfPages(params.fileBuffer);
    const now = new Date().toISOString();

    const chunkRows: Array<{
      document_id: string;
      squad_id: string;
      topic_id: string | null;
      page_number: number;
      chunk_index: number;
      content: string;
      created_at: string;
    }> = [];

    for (const page of pages) {
      if (!page.text) continue;
      const chunks = splitPageIntoChunks(page.text);
      chunks.forEach((content, idx) => {
        chunkRows.push({
          document_id: params.documentId,
          squad_id: params.squadId,
          topic_id: params.topicId,
          page_number: page.pageNumber,
          chunk_index: idx,
          content,
          created_at: now,
        });
      });
    }

    if (chunkRows.length === 0) {
      throw new Error(
        "No readable text chunks could be extracted from this PDF."
      );
    }

    // Write chunks in Firestore batches (max 500 ops/batch)
    for (let i = 0; i < chunkRows.length; i += 400) {
      const batch = db.batch();
      const slice = chunkRows.slice(i, i + 400);
      for (const row of slice) {
        const ref = db.collection("document_chunks").doc();
        batch.set(ref, { id: ref.id, ...row });
      }
      await batch.commit();
    }

    await docRef.update({
      processing_status: "processed",
      page_count: totalPages,
      error_message: null,
    });

    await recordStudyActivity({
      squadId: params.squadId,
      userId: params.uploadedBy,
      activityType: "document_uploaded",
      summary: `Uploaded "${params.fileName}" (${totalPages} pages, ${chunkRows.length} indexed chunks)`,
      metadata: {
        documentId: params.documentId,
        pageCount: totalPages,
        chunkCount: chunkRows.length,
      },
    });

    return {
      status: "processed" as const,
      pageCount: totalPages,
      chunkCount: chunkRows.length,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process PDF document.";
    await docRef.update({
      processing_status: "failed",
      error_message: message,
    });

    return {
      status: "failed" as const,
      error: message,
    };
  }
}
