import { GoogleGenAI } from "@google/genai";
import { zodToJsonSchema } from "zod-to-json-schema";
import {
  AIProviderError,
  type AIProvider,
  type StructuredGenerationParams,
} from "@/ai/providers/types";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const FALLBACK_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
];

function isRetriableModelError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    message.includes("404") ||
    message.includes("503") ||
    lower.includes("not_found") ||
    lower.includes("no longer available") ||
    lower.includes("unavailable") ||
    lower.includes("high demand")
  );
}

export class GeminiAIProvider implements AIProvider {
  readonly name = "gemini";

  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY);
  }

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new AIProviderError(
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local or use manual question fallback.",
        "MISSING_API_KEY"
      );
    }
    return new GoogleGenAI({ vertexai: false, apiKey });
  }

  async generateStructured<T>(
    params: StructuredGenerationParams<T>
  ): Promise<T> {
    const client = this.getClient();
    const requestedModel =
      params.modelOverride ||
      process.env.GEMINI_MODEL ||
      DEFAULT_GEMINI_MODEL;

    const rawJsonSchema = zodToJsonSchema(params.schema, {
      $refStrategy: "none",
    }) as Record<string, unknown>;
    delete rawJsonSchema.$schema;

    const candidateModels = Array.from(
      new Set([requestedModel, ...FALLBACK_MODELS])
    );

    try {
      let response;
      let lastModelErr: unknown;

      for (const modelName of candidateModels) {
        try {
          response = await client.models.generateContent({
            model: modelName,
            contents: params.prompt,
            config: {
              systemInstruction: params.systemInstruction,
              temperature: params.temperature ?? 0.2,
              responseMimeType: "application/json",
              responseJsonSchema: rawJsonSchema,
            },
          });
          break;
        } catch (err) {
          lastModelErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (!isRetriableModelError(msg)) {
            throw err;
          }
        }
      }

      if (!response) {
        throw lastModelErr ?? new Error("All Gemini models failed.");
      }

      const rawText = response.text;
      if (!rawText) {
        throw new AIProviderError(
          "Gemini returned an empty response.",
          "INVALID_OUTPUT"
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AIProviderError(
          "Gemini returned malformed JSON.",
          "INVALID_OUTPUT"
        );
      }

      const validated = params.schema.safeParse(parsedJson);
      if (!validated.success) {
        throw new AIProviderError(
          `Structured output validation failed: ${validated.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ")}`,
          "INVALID_OUTPUT"
        );
      }

      return validated.data;
    } catch (err) {
      if (err instanceof AIProviderError) {
        throw err;
      }
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("429") || message.toLowerCase().includes("quota")) {
        throw new AIProviderError(
          "Gemini API rate limit or quota reached. Please wait a moment and try again.",
          "RATE_LIMITED"
        );
      }
      throw new AIProviderError(
        `Gemini request failed: ${message}`,
        "PROVIDER_ERROR"
      );
    }
  }
}

let cachedProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (!cachedProvider) {
    cachedProvider = new GeminiAIProvider();
  }
  return cachedProvider;
}
