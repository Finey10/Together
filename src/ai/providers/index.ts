import { GeminiAIProvider } from "@/ai/providers/gemini-provider";
import { GroqAIProvider } from "@/ai/providers/groq-provider";
import {
  AIProviderError,
  type AIProvider,
  type StructuredGenerationParams,
} from "@/ai/providers/types";

/**
 * Prefers Groq (fast LPU inference) when GROQ_API_KEY is configured,
 * and falls back cleanly to Gemini when GEMINI_API_KEY is configured.
 */
class HybridAIProvider implements AIProvider {
  readonly name = "groq-with-gemini-fallback";
  private readonly groq = new GroqAIProvider();
  private readonly gemini = new GeminiAIProvider();

  isConfigured(): boolean {
    return this.groq.isConfigured() || this.gemini.isConfigured();
  }

  async generateStructured<T>(
    params: StructuredGenerationParams<T>
  ): Promise<T> {
    if (this.groq.isConfigured()) {
      try {
        return await this.groq.generateStructured(params);
      } catch (groqErr) {
        if (this.gemini.isConfigured()) {
          return this.gemini.generateStructured(params);
        }
        throw groqErr;
      }
    }

    if (this.gemini.isConfigured()) {
      return this.gemini.generateStructured(params);
    }

    throw new AIProviderError(
      "Neither GROQ_API_KEY nor GEMINI_API_KEY is configured on the server.",
      "MISSING_API_KEY"
    );
  }
}

let cachedProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (!cachedProvider) {
    cachedProvider = new HybridAIProvider();
  }
  return cachedProvider;
}
