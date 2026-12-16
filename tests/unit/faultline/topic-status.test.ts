import { describe, expect, it } from "vitest";
import {
  canTransitionRoundState,
  getActiveStageForState,
  isStageAcceptingSubmissions,
  isStageRevealed,
} from "@/services/faultline/state-machine";
import {
  aggregateTopicStatus,
  findSuggestedPeerExplainers,
} from "@/services/faultline/topic-status";

describe("FaultLine round state machine", () => {
  it("enforces valid transitions only", () => {
    expect(canTransitionRoundState("open", "locked")).toBe(true);
    expect(canTransitionRoundState("open", "revealed")).toBe(false);
    expect(canTransitionRoundState("locked", "revealed")).toBe(true);
    expect(canTransitionRoundState("revealed", "twin_open")).toBe(true);
    expect(canTransitionRoundState("revealed", "closed")).toBe(true);
    expect(canTransitionRoundState("twin_open", "twin_locked")).toBe(true);
    expect(canTransitionRoundState("twin_open", "twin_revealed")).toBe(false);
    expect(canTransitionRoundState("twin_locked", "twin_revealed")).toBe(true);
    expect(canTransitionRoundState("twin_revealed", "closed")).toBe(true);
    expect(canTransitionRoundState("closed", "open")).toBe(false);
  });

  it("tracks active stage and submission/reveal eligibility", () => {
    expect(getActiveStageForState("open")).toBe("original");
    expect(getActiveStageForState("twin_locked")).toBe("twin");
    expect(isStageAcceptingSubmissions("open", "original")).toBe(true);
    expect(isStageAcceptingSubmissions("locked", "original")).toBe(false);
    expect(isStageAcceptingSubmissions("twin_open", "twin")).toBe(true);
    expect(isStageRevealed("open", "original")).toBe(false);
    expect(isStageRevealed("revealed", "original")).toBe(true);
    expect(isStageRevealed("twin_open", "original")).toBe(true);
    expect(isStageRevealed("twin_open", "twin")).toBe(false);
    expect(isStageRevealed("twin_revealed", "twin")).toBe(true);
  });
});

describe("Topic status aggregation and peer explainer matching", () => {
  it("returns unassessed when no rounds exist", () => {
    const res = aggregateTopicStatus([]);
    expect(res.status).toBe("unassessed");
    expect(res.postDiscussionImproved).toBe(false);
  });

  it("does not declare Solid from a single round", () => {
    const res = aggregateTopicStatus([
      {
        roundId: "r1",
        questionStage: "original",
        classification: "solid",
        accuracy: 1,
        createdAt: "2026-12-16T10:00:00Z",
      },
    ]);
    expect(res.status).toBe("insufficient_evidence");
  });

  it("marks Solid after >= 2 high-accuracy solid rounds", () => {
    const res = aggregateTopicStatus([
      {
        roundId: "r1",
        questionStage: "original",
        classification: "solid",
        accuracy: 1,
        createdAt: "2026-12-16T10:00:00Z",
      },
      {
        roundId: "r2",
        questionStage: "original",
        classification: "solid",
        accuracy: 0.9,
        createdAt: "2026-12-16T11:00:00Z",
      },
    ]);
    expect(res.status).toBe("solid");
  });

  it("tracks twin improvement separately without faking long-term Solid status", () => {
    const res = aggregateTopicStatus([
      {
        roundId: "r1",
        questionStage: "original",
        classification: "shared_blind_spot",
        accuracy: 0.25,
        createdAt: "2026-12-16T10:00:00Z",
      },
      {
        roundId: "r1",
        questionStage: "twin",
        classification: "solid",
        accuracy: 1,
        createdAt: "2026-12-16T10:15:00Z",
      },
    ]);
    expect(res.status).toBe("weak");
    expect(res.postDiscussionImproved).toBe(true);
  });

  it("suggests peer explainers only with >= 2 confident correct questions and opt-in", () => {
    const suggestions = findSuggestedPeerExplainers("Deadlocks", [
      {
        userId: "u1",
        displayName: "Aarav",
        optIn: true,
        questionId: "q1",
        isCorrect: true,
        confidence: "high",
      },
      {
        userId: "u1",
        displayName: "Aarav",
        optIn: true,
        questionId: "q2",
        isCorrect: true,
        confidence: "medium",
      },
      {
        userId: "u2",
        displayName: "Diya",
        optIn: false,
        questionId: "q1",
        isCorrect: true,
        confidence: "high",
      },
      {
        userId: "u2",
        displayName: "Diya",
        optIn: false,
        questionId: "q2",
        isCorrect: true,
        confidence: "high",
      },
      {
        userId: "u3",
        displayName: "Kabir",
        optIn: true,
        questionId: "q1",
        isCorrect: true,
        confidence: "low",
      },
      {
        userId: "u3",
        displayName: "Kabir",
        optIn: true,
        questionId: "q2",
        isCorrect: true,
        confidence: "high",
      },
    ]);

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]?.displayName).toBe("Aarav");
    expect(suggestions[0]?.summary).toContain("2 of 2");
  });
});
