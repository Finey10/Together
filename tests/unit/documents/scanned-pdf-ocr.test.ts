import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { extractTextMock, getDocumentProxyMock, generateContentMock, createPartFromBase64Mock } =
  vi.hoisted(() => ({
    extractTextMock: vi.fn(),
    getDocumentProxyMock: vi.fn<
      (received: Uint8Array) => Promise<Record<string, unknown>>
    >(async () => ({})),
    generateContentMock: vi.fn(),
    createPartFromBase64Mock: vi.fn((data: string, mimeType: string) => ({
      inlineData: { data, mimeType },
    })),
  }));

vi.mock("unpdf", () => ({
  getDocumentProxy: getDocumentProxyMock,
  extractText: extractTextMock,
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
  createPartFromBase64: createPartFromBase64Mock,
}));

import { extractPdfPages } from "@/services/documents/pdf-ingestion";

describe("Scanned PDF OCR fallback", () => {
  const samplePdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("extracts text directly when unpdf finds enough readable characters without invoking Gemini OCR", async () => {
    extractTextMock.mockResolvedValueOnce({
      totalPages: 1,
      text: ["Hamming code uses redundant parity bits placed at powers of two to detect and correct single-bit errors."],
    });

    const result = await extractPdfPages(samplePdfBytes);
    expect(samplePdfBytes.byteLength).toBe(8);
    expect(result.totalPages).toBe(1);
    expect(result.pages).toEqual([
      {
        pageNumber: 1,
        text: "Hamming code uses redundant parity bits placed at powers of two to detect and correct single-bit errors.",
      },
    ]);
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it("falls back to Gemini multimodal PDF OCR page-by-page even when unpdf detaches the buffer it receives", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    getDocumentProxyMock.mockImplementationOnce(async (received: Uint8Array) => {
      // Simulate PDF.js transferring/detaching the ArrayBuffer passed to unpdf
      structuredClone(received.buffer, { transfer: [received.buffer] });
      return {};
    });
    extractTextMock.mockResolvedValueOnce({
      totalPages: 2,
      text: ["", "   "],
    });
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        pages: [
          {
            pageNumber: 2,
            text: "Dijkstra shortest path algorithm in C computes minimum cost paths.",
          },
          {
            pageNumber: 1,
            text: "Hamming code generation and error detection program in C.",
          },
        ],
      }),
    });

    const result = await extractPdfPages(samplePdfBytes);
    expect(samplePdfBytes.byteLength).toBe(8);
    expect(createPartFromBase64Mock).toHaveBeenCalledWith(
      Buffer.from(samplePdfBytes).toString("base64"),
      "application/pdf"
    );
    expect(result.totalPages).toBe(2);
    expect(result.pages).toEqual([
      {
        pageNumber: 1,
        text: "Hamming code generation and error detection program in C.",
      },
      {
        pageNumber: 2,
        text: "Dijkstra shortest path algorithm in C computes minimum cost paths.",
      },
    ]);
  });

  it("fails clearly when a PDF is scanned and GEMINI_API_KEY is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    extractTextMock.mockResolvedValueOnce({
      totalPages: 3,
      text: ["", "", ""],
    });

    await expect(extractPdfPages(samplePdfBytes)).rejects.toThrow(
      /GEMINI_API_KEY is not configured/i
    );
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it("rejects clearly when Gemini OCR also returns insufficient text", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    extractTextMock.mockResolvedValueOnce({
      totalPages: 1,
      text: [""],
    });
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        pages: [{ pageNumber: 1, text: "blank" }],
      }),
    });

    await expect(extractPdfPages(samplePdfBytes)).rejects.toThrow(
      /scanned or image-only/i
    );
  });
});
