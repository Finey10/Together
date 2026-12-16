import { NextResponse } from "next/server";

const WINDOW_MS = 60_000;
const limits = {
  bloom: 10,
  copilot: 4,
  bloomHistory: 60,
  prepareQuestions: 10,
  extractTopics: 10,
  joinSquad: 10,
};

// TODO(production): use shared atomic counters across instances and restarts.
const counts = new Map<string, number>();
let currentMinute = 0;

export function checkRateLimit(userId: string, action: keyof typeof limits) {
  const now = Date.now();
  const minute = Math.floor(now / WINDOW_MS);
  if (minute !== currentMinute) {
    counts.clear();
    currentMinute = minute;
  }

  const key = `${action}:${userId}`;
  const count = counts.get(key) ?? 0;
  if (count >= limits[action]) {
    const retryAfter = Math.ceil((WINDOW_MS - now % WINDOW_MS) / 1000);
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    );
  }
  counts.set(key, count + 1);
  return null;
}
