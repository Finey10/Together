import { zodToJsonSchema } from "zod-to-json-schema";
import {
  AIProviderError,
  type AIProvider,
  type StructuredGenerationParams,
} from "@/ai/providers/types";

const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const FALLBACK_GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "llama-3.1-8b-instant",
];

interface GroqChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
    code?: string;
  };
}

export class GroqAIProvider implements AIProvider {
  readonly name = "groq";

  isConfigured(): boolean {
    return Boolean(process.env.GROQ_API_KEY);
  }

  async generateStructured<T>(
    params: StructuredGenerationParams<T>
  ): Promise<T> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new AIProviderError(
        "GROQ_API_KEY is not configured on the server.",
        "MISSING_API_KEY"
      );
    }

    const requestedModel =
      params.modelOverride || process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;

    const rawJsonSchema = zodToJsonSchema(params.schema, {
      $refStrategy: "none",
    }) as Record<string, unknown>;
    delete rawJsonSchema.$schema;

    const schemaInstruction = `${params.systemInstruction}

OUTPUT FORMAT REQUIREMENT:
Return ONLY a single valid JSON object (no markdown fences, no commentary) matching this exact JSON Schema:
${JSON.stringify(rawJsonSchema)}`;

    const candidateModels = Array.from(
      new Set([requestedModel, ...FALLBACK_GROQ_MODELS])
    );

    let lastError: AIProviderError | null = null;

    for (const model of candidateModels) {
      try {
        const res = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              temperature: params.temperature ?? 0.2,
              response_format: { type: "json_object" },
              messages: [
                { role: "system", content: schemaInstruction },
                { role: "user", content: params.prompt },
              ],
            }),
          }
        );

        const body = (await res.json()) as GroqChatCompletionResponse;

        if (!res.ok) {
          const msg = body.error?.message || `Groq HTTP ${res.status}`;
          if (res.status === 429) {
            lastError = new AIProviderError(
              `Groq rate limit reached: ${msg}`,
              "RATE_LIMITED"
            );
            continue;
          }
          if (res.status === 404 || res.status === 503) {
            lastError = new AIProviderError(msg, "PROVIDER_ERROR");
            continue;
          }
          throw new AIProviderError(`Groq request failed: ${msg}`, "PROVIDER_ERROR");
        }

        const rawText = body.choices?.[0]?.message?.content;
        if (!rawText) {
          lastError = new AIProviderError(
            "Groq returned an empty response.",
            "INVALID_OUTPUT"
          );
          continue;
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawText);
        } catch {
          lastError = new AIProviderError(
            "Groq returned malformed JSON.",
            "INVALID_OUTPUT"
          );
          continue;
        }

        const validated = params.schema.safeParse(parsedJson);
        if (!validated.success) {
          lastError = new AIProviderError(
            `Structured output validation failed: ${validated.error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; ")}`,
            "INVALID_OUTPUT"
          );
          continue;
        }

        return validated.data;
      } catch (err) {
        if (err instanceof AIProviderError) {
          lastError = err;
          if (err.code === "MISSING_API_KEY") throw err;
          continue;
        }
        const message = err instanceof Error ? err.message : String(err);
        lastError = new AIProviderError(
          `Groq request failed: ${message}`,
          "PROVIDER_ERROR"
        );
      }
    }

    throw (
      lastError ??
      new AIProviderError("All Groq models failed.", "PROVIDER_ERROR")
    );
  }
}
