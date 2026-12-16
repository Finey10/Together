import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  REVEAL_LOCK_MINUTES,
  submitRoundAnswer,
  transitionRoundState,
} from "@/services/assessments/round-service";
import { recordStudyActivity } from "@/services/squads/squad-service";

vi.mock("@/services/squads/squad-service", () => ({ recordStudyActivity: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({ getAdminDb: () => db }));

type Row = Record<string, unknown>;
type Ref = { id: string; path: string };
const rows = new Map<string, Row>();
const commits: string[][] = [];

function collection(name: string) {
  const filters: [string, unknown][] = [];
  return {
    doc: (id: string) => ({ id, path: `${name}/${id}` }),
    where(field: string, op: string, value: unknown) {
      expect(op).toBe("==");
      filters.push([field, value]);
      return this;
    },
    read() {
      const docs = Array.from(rows.entries())
        .filter(([path, data]) => path.startsWith(name + "/") &&
          filters.every(([field, value]) => data[field] === value))
        .map(([path, data]) => ({ id: path.split("/")[1], data: () => data }));
      return { docs, empty: docs.length === 0 };
    },
  };
}

// Stage writes until the callback succeeds and enforce Firestore's read-before-write rule.
function transaction(pending: Map<string, Row>) {
  return {
    get(ref: Ref | ReturnType<typeof collection>) {
      if (pending.size) throw new Error("Read after write");
      if ("read" in ref) return ref.read();
      return { id: ref.id, exists: rows.has(ref.path), data: () => rows.get(ref.path) };
    },
    set(ref: Ref, data: Row) { pending.set(ref.path, data); },
    create(ref: Ref, data: Row) {
      if (rows.has(ref.path)) throw new Error("Already exists");
      pending.set(ref.path, data);
    },
    update(ref: Ref, data: Row) {
      if (!rows.has(ref.path)) throw new Error("Missing document");
      pending.set(ref.path, { ...rows.get(ref.path), ...data });
    },
  };
}

const db = {
  collection,
  async runTransaction(run: (tx: ReturnType<typeof transaction>) => Promise<unknown>) {
    const pending = new Map<string, Row>();
    const result = await run(transaction(pending));
    if (pending.size) commits.push([...pending.keys()]);
    pending.forEach((value, path) => rows.set(path, value));
    return result;
  },
};

const params = { squadId: "s", roundId: "r", userId: "creator", ownerId: "owner" };
const answer = {
  ...params, questionStage: "original", selectedOptionId: "A", confidence: "high",
} as const;
const reveal = { ...params, targetState: "revealed" } as const;
const timeout = REVEAL_LOCK_MINUTES * 60_000;

function round(state: string, elapsed = 0) {
  rows.set("quiz_rounds/r", {
    squad_id: "s", created_by: "creator", state, topic_id: "t",
    original_question_id: "q", twin_question_id: "twin",
    locked_at: new Date(Date.now() - elapsed).toISOString(),
  });
}

function submit(user: string, stage = "original") {
  rows.set(`submissions/r_${stage}_${user}`, {
    round_id: "r", user_id: user, question_stage: stage,
    selected_option_id: "A", confidence: "high",
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  rows.clear();
  commits.length = 0;
  rows.set("topics/t", { status: "unassessed" });
  rows.set("question_keys/q", { correct_option_id: "A" });
  rows.set("question_keys/twin", { correct_option_id: "B" });
  for (const user_id of ["a", "b", "c"]) {
    rows.set(`squad_members/s_${user_id}`, { squad_id: "s", user_id });
  }
});

afterEach(() => { vi.useRealTimers(); });

it("rejects a double submit without replacing the first answer", async () => {
  round("open");
  await submitRoundAnswer(answer);
  await expect(submitRoundAnswer({ ...answer, selectedOptionId: "B" }))
    .rejects.toMatchObject({ status: 409, message: expect.stringContaining("already submitted") });
  expect(rows.get("submissions/r_original_creator")?.selected_option_id).toBe("A");
  expect(commits).toHaveLength(1);
});

it("rejects a submission to a closed stage", async () => {
  round("locked");
  await expect(submitRoundAnswer(answer))
    .rejects.toMatchObject({ status: 409, message: expect.stringContaining("closed") });
  expect(commits).toHaveLength(0);
});

it("denies another member even for locking", async () => {
  round("open");
  await expect(transitionRoundState({ ...params, userId: "other", targetState: "locked" }))
    .rejects.toMatchObject({ status: 403 });
  expect(commits).toHaveLength(0);
});

it.each(["creator", "owner"])("allows %s to lock", async userId => {
  round("open");
  await transitionRoundState({ ...params, userId, targetState: "locked" });
  expect(rows.get("quiz_rounds/r")?.state).toBe("locked");
});

it.each(["revealed", "twin_revealed"] as const)("requires every current member for early %s", async targetState => {
  const twin = targetState === "twin_revealed";
  round(twin ? "twin_locked" : "locked", timeout - 1);
  for (const user of ["a", "b", "former"]) submit(user, twin ? "twin" : "original");
  submit("c", twin ? "original" : "twin");
  await expect(transitionRoundState({ ...params, targetState })).rejects.toMatchObject({ status: 409 });
  expect(commits).toHaveLength(0);
});

it("allows the owner to reveal at the lock timeout without all submissions", async () => {
  round("locked", timeout);
  await transitionRoundState({ ...reveal, userId: "owner" });
  expect(rows.get("round_aggregates/r_original")?.valid_submission_count).toBe(0);
});

it.each(["original", "twin"] as const)("commits %s reveal atomically and makes retries idempotent", async stage => {
  const twin = stage === "twin";
  const targetState = twin ? "twin_revealed" : "revealed";
  round(twin ? "twin_locked" : "locked");
  for (const user of ["a", "b", "c"]) submit(user, stage);
  rows.set("topic_assessments/previous", {
    topic_id: "t", round_id: "prior", question_stage: "original",
    question_id: "previous", valid_submission_count: 3,
    accuracy: 1, classification: "solid", created_at: "2025-01-01T00:00:00Z",
  });
  vi.mocked(recordStudyActivity).mockImplementationOnce(async () => {
    expect(commits).toHaveLength(1);
  });
  const first = await transitionRoundState({ ...params, targetState });
  expect(commits).toEqual([[
    "quiz_rounds/r", `round_aggregates/r_${stage}`, `topic_assessments/r_${stage}`, "topics/t",
  ]]);
  expect(rows.get("quiz_rounds/r")?.state).toBe(targetState);
  expect(rows.get(`round_aggregates/r_${stage}`)).toMatchObject({
    evidence_strength: twin ? "limited" : "moderate",
    valid_submission_count: 3, classification: twin ? "shared_blind_spot" : "solid",
  });
  expect(rows.get(`topic_assessments/r_${stage}`)).toMatchObject({
    accuracy: twin ? 0 : 1, question_id: twin ? "twin" : "q", valid_submission_count: 3,
  });
  expect(rows.get("topics/t")?.status).toBe(twin ? "insufficient_evidence" : "solid");

  vi.advanceTimersByTime(1000);
  await expect(transitionRoundState({ ...params, targetState })).resolves.toEqual(first);
  expect(commits).toHaveLength(1);
  expect(recordStudyActivity).toHaveBeenCalledOnce();
  await expect(transitionRoundState({ ...params, targetState, userId: "other" }))
    .rejects.toMatchObject({ status: 403 });
});

it("reports a missing answer key and leaves the round locked for retry", async () => {
  round("locked", timeout);
  rows.delete("question_keys/q");
  await expect(transitionRoundState(reveal)).rejects.toMatchObject({
    status: 500, message: "Protected answer key missing for this question.",
  });
  expect(rows.get("quiz_rounds/r")?.state).toBe("locked");
  expect(commits).toHaveLength(0);
  expect(recordStudyActivity).not.toHaveBeenCalled();
  rows.set("question_keys/q", { correct_option_id: "A" });
  await transitionRoundState(reveal);
  expect(rows.get("quiz_rounds/r")?.state).toBe("revealed");
});

it("rolls back the entire reveal if the topic update fails", async () => {
  round("locked", timeout);
  rows.delete("topics/t");
  await expect(transitionRoundState(reveal)).rejects.toThrow("Missing document");
  expect(rows.get("quiz_rounds/r")?.state).toBe("locked");
  expect(rows.has("round_aggregates/r_original")).toBe(false);
  expect(rows.has("topic_assessments/r_original")).toBe(false);
  expect(recordStudyActivity).not.toHaveBeenCalled();
});
