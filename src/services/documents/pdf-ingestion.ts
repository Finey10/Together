import { getAdminDb } from "@/lib/firebase/admin";
import { recordStudyActivity } from "@/services/squads/squad-service";
import {
  extractImageText,
  extractScannedPdfPages,
} from "@/services/documents/image-ingestion";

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
  // unpdf/PDF.js transfers and detaches the passed buffer's ArrayBuffer, so pass a copy
  // to preserve the original bytes for scanned-PDF OCR fallback.
  const pdf = await getDocumentProxy(buffer.slice());
  const { totalPages, text } = await extractText(pdf, { mergePages: false });

  const pageStrings = Array.isArray(text) ? text : [String(text ?? "")];
  const pages: ExtractedPageText[] = pageStrings.map((raw, idx) => ({
    pageNumber: idx + 1,
    text: raw.replace(/\u0000/g, "").trim(),
  }));

  const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
  if (totalChars < MIN_READABLE_CHARS) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error(
        "This PDF appears to be scanned or image-only (no extractable text found), and GEMINI_API_KEY is not configured for scanned PDF OCR."
      );
    }

    try {
      const ocrPages = await extractScannedPdfPages(buffer, totalPages);
      const ocrTotalChars = ocrPages.reduce((acc, p) => acc + p.text.length, 0);
      if (ocrTotalChars >= MIN_READABLE_CHARS) {
        return {
          pages: ocrPages,
          totalPages: Math.max(totalPages, ocrPages.length),
        };
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(
        `This PDF appears to be scanned or image-only, and OCR could not read it: ${detail}`
      );
    }

    throw new Error(
      "This PDF appears to be scanned or image-only and did not contain enough readable text after OCR."
    );
  }

  return { pages, totalPages };
}

export async function processAndStoreStudyDocument(params: {
  documentId: string;
  squadId: string;
  topicId: string | null;
  uploadedBy: string;
  fileName: string;
  kind: "pdf" | "image";
  mimeType: string;
  fileBuffer: Uint8Array;
}) {
  const db = getAdminDb();
  const docRef = db.collection("documents").doc(params.documentId);

  await docRef.update({ processing_status: "processing", error_message: null });

  try {
    let pages: ExtractedPageText[];
    let totalPages: number;

    if (params.kind === "image") {
      const imageText = await extractImageText(
        params.fileBuffer,
        params.mimeType
      );
      pages = [{ pageNumber: 1, text: imageText }];
      totalPages = 1;
    } else {
      const pdfResult = await extractPdfPages(params.fileBuffer);
      pages = pdfResult.pages;
      totalPages = pdfResult.totalPages;
    }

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
        "No readable text chunks could be extracted from this file."
      );
    }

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
      summary: `Uploaded "${params.fileName}" (${totalPages} ${totalPages === 1 ? "page" : "pages"}, ${chunkRows.length} indexed chunks)`,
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
      err instanceof Error ? err.message : "Failed to process study material.";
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

export async function processAndStorePdfDocument(params: {
  documentId: string;
  squadId: string;
  topicId: string | null;
  uploadedBy: string;
  fileName: string;
  fileBuffer: Uint8Array;
}) {
  return processAndStoreStudyDocument({
    ...params,
    kind: "pdf",
    mimeType: "application/pdf",
  });
}
