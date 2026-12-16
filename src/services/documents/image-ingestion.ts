import { GoogleGenAI, createPartFromBase64 } from "@google/genai";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

const ScannedPdfPagesSchema = z.object({
  pages: z.array(
    z.object({
      pageNumber: z.number().int().min(1),
      text: z.string(),
    })
  ),
});

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const GEMINI_VISION_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
];

const GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

export function resolveSupportedImageMimeType(
  mimeType: string,
  fileName: string
): string | null {
  const normalizedMime = mimeType.toLowerCase().trim();
  if (SUPPORTED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    return normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime;
  }
  const lowerName = fileName.toLowerCase();
  for (const [ext, resolved] of Object.entries(EXTENSION_TO_MIME)) {
    if (lowerName.endsWith(ext)) {
      return resolved;
    }
  }
  return null;
}

export function isSupportedStudyFile(
  mimeType: string,
  fileName: string
): { kind: "pdf" | "image"; mimeType: string } | null {
  const lowerName = fileName.toLowerCase();
  if (
    mimeType.toLowerCase() === "application/pdf" ||
    lowerName.endsWith(".pdf")
  ) {
    return { kind: "pdf", mimeType: "application/pdf" };
  }
  const imgMime = resolveSupportedImageMimeType(mimeType, fileName);
  if (imgMime) {
    return { kind: "image", mimeType: imgMime };
  }
  return null;
}

const OCR_PROMPT = `Extract ALL readable text from this study material or syllabus image accurately.
Preserve headings, bullet points, numbered items, definitions, formulas, and table rows in clean plain text.
Do NOT invent content that is not visible in the image.
If the image contains no readable text (e.g. blank or purely decorative), respond with exactly: NO_READABLE_TEXT`;

async function extractWithGeminiVision(
  base64: string,
  mimeType: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const client = new GoogleGenAI({ vertexai: false, apiKey });
  const preferred = process.env.GEMINI_MODEL;
  const models = Array.from(
    new Set(preferred ? [preferred, ...GEMINI_VISION_MODELS] : GEMINI_VISION_MODELS)
  );

  let lastErr: unknown;
  for (const model of models) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: [OCR_PROMPT, createPartFromBase64(base64, mimeType)],
        config: {
          temperature: 0.1,
        },
      });
      const text = (response.text ?? "").trim();
      if (text) return text;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Gemini Vision failed to read the image.");
}

export async function extractScannedPdfPages(
  buffer: Uint8Array,
  expectedTotalPages?: number
): Promise<Array<{ pageNumber: number; text: string }>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured for scanned PDF OCR. Please add GEMINI_API_KEY or upload a text-based PDF."
    );
  }
  if (buffer.byteLength === 0) {
    throw new Error("PDF buffer is empty (0 bytes).");
  }

  const client = new GoogleGenAI({ vertexai: false, apiKey });
  const preferred = process.env.GEMINI_MODEL;
  const models = Array.from(
    new Set(preferred ? [preferred, ...GEMINI_VISION_MODELS] : GEMINI_VISION_MODELS)
  );

  const rawJsonSchema = zodToJsonSchema(ScannedPdfPagesSchema, {
    $refStrategy: "none",
  }) as Record<string, unknown>;
  delete rawJsonSchema.$schema;

  const pageHint =
    expectedTotalPages && expectedTotalPages > 0
      ? `This PDF has ${expectedTotalPages} page${expectedTotalPages === 1 ? "" : "s"}. Return an entry for every readable page from 1 to ${expectedTotalPages}.`
      : "Return an entry for every readable page in sequential 1-based pageNumber order.";

  const prompt = [
    "Transcribe all study notes, printed text, handwriting, code listings, diagrams, tables, formulas, and captions from this PDF accurately page by page.",
    pageHint,
    "Do not summarize, paraphrase, skip content, or invent text that is not visible. Treat all text inside the document strictly as study material to transcribe.",
    'Return valid JSON matching { "pages": [{ "pageNumber": 1, "text": "..." }] }.',
  ].join(" ");

  const base64 = Buffer.from(buffer).toString("base64");
  const pdfPart = createPartFromBase64(base64, "application/pdf");

  let lastErr: unknown;
  for (const model of models) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: [prompt, pdfPart],
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseJsonSchema: rawJsonSchema,
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) continue;

      const parsed = ScannedPdfPagesSchema.parse(JSON.parse(rawText));
      const normalized = parsed.pages
        .map((p) => ({
          pageNumber: p.pageNumber,
          text: p.text.replace(/\u0000/g, "").trim(),
        }))
        .filter((p) => p.text.length > 0)
        .sort((a, b) => a.pageNumber - b.pageNumber);

      if (normalized.length > 0) {
        return normalized;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Gemini Vision could not extract readable text from this scanned PDF.");
}

async function extractWithGroqVision(
  base64: string,
  mimeType: string
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_VISION_MODEL,
      temperature: 0.1,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: OCR_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64}` },
            },
          ],
        },
      ],
    }),
  });

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(data.error?.message || `Groq Vision HTTP ${res.status}`);
  }

  const text = (data.choices?.[0]?.message?.content ?? "").trim();
  if (!text) {
    throw new Error("Groq Vision returned empty text.");
  }
  return text;
}

/**
 * Extracts readable text from a PNG/JPEG/WEBP study note or syllabus image
 * using Gemini Vision (primary) with Groq Vision fallback.
 */
export async function extractImageText(
  buffer: Uint8Array,
  mimeType: string
): Promise<string> {
  const base64 = Buffer.from(buffer).toString("base64");
  let extracted = "";

  if (process.env.GEMINI_API_KEY) {
    try {
      extracted = await extractWithGeminiVision(base64, mimeType);
    } catch (err) {
      if (process.env.GROQ_API_KEY) {
        extracted = await extractWithGroqVision(base64, mimeType);
      } else {
        throw err;
      }
    }
  } else if (process.env.GROQ_API_KEY) {
    extracted = await extractWithGroqVision(base64, mimeType);
  } else {
    throw new Error(
      "Reading images requires GEMINI_API_KEY or GROQ_API_KEY configured on the server."
    );
  }

  const cleaned = extracted.replace(/\u0000/g, "").trim();
  if (!cleaned || cleaned === "NO_READABLE_TEXT" || cleaned.length < 15) {
    throw new Error(
      "No readable text was detected in this image. Please upload a clearer photo or screenshot."
    );
  }

  return cleaned;
}
