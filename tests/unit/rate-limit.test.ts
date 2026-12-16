import { afterEach, expect, it, vi } from "vitest";
import { checkRateLimit } from "@/lib/api/rate-limit";

afterEach(() => { vi.useRealTimers(); });

it.each(["copilot", "bloom", "prepareQuestions", "extractTopics", "joinSquad", "bloomHistory"] as const)(
  "limits %s independently by user and resets after one minute", action => {
    vi.useFakeTimers({ now: 0 });
    const limit = action === "bloomHistory" ? 60 : action === "copilot" ? 4 : 10;
    for (let i = 0; i < limit; i++) {
      expect(checkRateLimit("alice", action)).toBeNull();
    }
    const denied = checkRateLimit("alice", action);
    expect(denied?.status).toBe(429);
    expect(denied?.headers.get("Retry-After")).toBe("60");
    expect(checkRateLimit("bob", action)).toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(checkRateLimit("alice", action)).toBeNull();
  }
);
