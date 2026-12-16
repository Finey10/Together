import type { z } from "zod";

export interface StructuredGenerationParams<T> {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  signal?: AbortSignal;
  modelOverride?: string;
  temperature?: number;
}

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateStructured<T>(params: StructuredGenerationParams<T>): Promise<T>;
}

export class AIProviderError extends Error {
  code:
    | "MISSING_API_KEY"
    | "RATE_LIMITED"
    | "INVALID_OUTPUT"
    | "PROVIDER_ERROR";
  constructor(
    message: string,
    code:
      | "MISSING_API_KEY"
      | "RATE_LIMITED"
      | "INVALID_OUTPUT"
      | "PROVIDER_ERROR"
  ) {
    super(message);
    this.code = code;
  }
}
