import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthorizationError } from "@/lib/auth/squad-auth";
import { RoundServiceError } from "@/services/assessments/round-service";
import { AIProviderError } from "@/ai/providers/types";

export function handleApiError(err: unknown) {
  if (err instanceof AuthorizationError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof RoundServiceError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof AIProviderError) {
    const status =
      err.code === "RATE_LIMITED"
        ? 429
        : err.code === "MISSING_API_KEY"
        ? 503
        : 502;
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: err.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const message =
    err instanceof Error ? err.message : "An unexpected error occurred.";
  return NextResponse.json({ error: message }, { status: 500 });
}
