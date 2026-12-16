import { createHash } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import type { CopilotInput, CopilotResponse } from "@/ai/schemas/copilot";

export const COPILOT_DAILY_CAP = 20;
const CACHE_MS = 10 * 60_000;
type Admission = { result: Promise<CopilotResponse> } | null;
const cache = new Map<string, { expires: number; admission: Promise<Admission> }>();

// A transaction makes the daily budget shared across app instances and squads.
async function reserve(userId: string) {
  const db = getAdminDb();
  const ref = db.collection("copilot_usage").doc(userId);
  const day = new Date().toISOString().slice(0, 10);
  return db.runTransaction(async tx => {
    const previous = (await tx.get(ref)).data();
    const count = previous?.day === day ? Number(previous.count) : 0;
    if (count >= COPILOT_DAILY_CAP) return false;
    tx.set(ref, { day, count: count + 1 });
    return true;
  });
}

// Keep private responses in process memory only. Coalesce concurrent identical requests.
export function cachedCopilot(
  userId: string, squadId: string, input: CopilotInput, examDate: string | null,
  run: () => Promise<CopilotResponse>
) {
  const key = createHash("sha256").update(JSON.stringify([userId, squadId, input, examDate])).digest("hex");
  const now = Date.now();
  for (const [id, entry] of cache) if (entry.expires <= now) cache.delete(id);
  const hit = cache.get(key);
  if (hit) return hit.admission;

  const admission = reserve(userId).then(allowed => allowed ? { result: run() } : null);
  const entry = { expires: now + CACHE_MS, admission };
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, entry);
  const discard = () => { if (cache.get(key) === entry) cache.delete(key); };
  admission.then(job => job?.result).then(value => {
    if (!value || value.cards.some(c => c.status === "error")) discard();
    else entry.expires = Date.now() + CACHE_MS;
  }, discard);
  return admission;
}
