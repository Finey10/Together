import { createHash } from "node:crypto";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import { YouTubeVideoSchema, type YouTubeVideo } from "@/ai/schemas/copilot";
import { YouTubeQuotaError } from "./youtube";

// Internal units. Reserve the search and its one batched metadata request together.
export const YOUTUBE_DAILY_BUDGET = 9_000;
const LOOKUP_COST = 100 + 1;
const CACHE_MS = 24 * 60 * 60_000;
const pacificDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" });
const Videos = z.array(YouTubeVideoSchema).max(3);

export function normalizeQuery(query: string) {
  return query.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

export async function cachedVideos(
  query: string, signal: AbortSignal, load: () => Promise<YouTubeVideo[]>
): Promise<YouTubeVideo[]> {
  const db = getAdminDb();
  const hash = createHash("sha256").update(normalizeQuery(query)).digest("hex");
  const cache = db.collection("youtube_cache").doc(hash);
  const budget = db.collection("youtube_usage").doc(pacificDay.format(Date.now()));
  const hit = await db.runTransaction(async tx => {
    const row = (await tx.get(cache)).data();
    if (row && row.expiresAt > Date.now()) {
      const parsed = Videos.safeParse(row.videos);
      if (parsed.success) return parsed.data;
    }
    const spent = Number((await tx.get(budget)).data()?.spent ?? 0);
    if (spent + LOOKUP_COST > YOUTUBE_DAILY_BUDGET || signal.aborted) return [];
    tx.set(budget, { spent: spent + LOOKUP_COST });
    return null;
  });
  if (hit !== null) return hit;
  signal.throwIfAborted();
  try {
    const videos = Videos.parse(await load());
    await cache.set({ videos, expiresAt: Date.now() + CACHE_MS });
    return videos;
  } catch (error) {
    if (error instanceof YouTubeQuotaError) {
      // A project may have spent some of its allowance outside Together.
      await budget.set({ spent: YOUTUBE_DAILY_BUDGET });
      return [];
    }
    throw error;
  }
}
