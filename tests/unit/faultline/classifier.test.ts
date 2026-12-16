import { describe, expect, it } from "vitest";
import { classifyFaultLineRound } from "@/services/faultline/classifier";
import type { SubmissionRecord } from "@/types/domain";

function sub(
  userId: string,
  selectedOptionId: "A" | "B" | "C" | "D",
  confidence: "low" | "medium" | "high"
): SubmissionRecord {
  return { userId, selectedOptionId, confidence };
}

describe("FaultLine deterministic classifier (24 edge cases)", () => {
  it("1. Insufficient Evidence: 0 submissions", () => {
    const res = classifyFaultLineRound([], "A");
    expect(res.classification).toBe("insufficient_evidence");
    expect(res.validSubmissionCount).toBe(0);
    expect(res.accuracy).toBe(0);
  });

  it("2. Insufficient Evidence: 1 correct high-confidence submission", () => {
    const res = classifyFaultLineRound([sub("u1", "A", "high")], "A");
    expect(res.classification).toBe("insufficient_evidence");
  });

  it("3. Insufficient Evidence: 2 identical wrong high-confidence submissions (< 3 total)", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "B", "high"), sub("u2", "B", "high")],
      "A"
    );
    expect(res.classification).toBe("insufficient_evidence");
  });

  it("4. Solid: 3 submissions all correct with high confidence", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "A", "high"), sub("u2", "A", "high"), sub("u3", "A", "high")],
      "A"
    );
    expect(res.classification).toBe("solid");
    expect(res.accuracy).toBe(1);
    expect(res.individualFragileCount).toBe(0);
    expect(res.dominantMisconceptionOption).toBeNull();
  });

  it("5. Solid: 4 submissions all correct with mix of medium and high confidence", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "C", "medium"),
        sub("u2", "C", "high"),
        sub("u3", "C", "medium"),
        sub("u4", "C", "high"),
      ],
      "C"
    );
    expect(res.classification).toBe("solid");
    expect(res.individualFragileCount).toBe(0);
  });

  it("6. Fragile: 3 submissions all correct, 1 low confidence", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "B", "high"), sub("u2", "B", "medium"), sub("u3", "B", "low")],
      "B"
    );
    expect(res.classification).toBe("fragile");
    expect(res.individualFragileCount).toBe(1);
    expect(res.fragileSubmissionUserIds).toEqual(["u3"]);
  });

  it("7. Fragile: 4 submissions all correct, all low confidence", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "D", "low"),
        sub("u2", "D", "low"),
        sub("u3", "D", "low"),
        sub("u4", "D", "low"),
      ],
      "D"
    );
    expect(res.classification).toBe("fragile");
    expect(res.individualFragileCount).toBe(4);
  });

  it("8. Shared Blind Spot: 3 submissions, 2 pick same wrong option with high confidence (66.7% >= 50%)", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "B", "high"), sub("u2", "B", "high"), sub("u3", "A", "medium")],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
    expect(res.dominantMisconceptionOption).toBe("B");
  });

  it("9. Shared Blind Spot: 4 submissions, exact 50% (2/4) pick same wrong option with 2 high confidence", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "C", "high"),
        sub("u2", "C", "high"),
        sub("u3", "A", "high"),
        sub("u4", "D", "low"),
      ],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
    expect(res.dominantMisconceptionOption).toBe("C");
  });

  it("10. Shared Blind Spot takes priority over Split Understanding when 3+ options exist", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "high"),
        sub("u2", "B", "high"),
        sub("u3", "B", "medium"),
        sub("u4", "C", "low"),
        sub("u5", "D", "low"),
      ],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
    expect(res.dominantMisconceptionOption).toBe("B");
  });

  it("11. Shared Blind Spot: 4 submissions, 3 pick wrong B (2 high, 1 low)", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "high"),
        sub("u2", "B", "high"),
        sub("u3", "B", "low"),
        sub("u4", "A", "high"),
      ],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
    expect(res.individualFragileCount).toBe(1);
  });

  it("12. NOT Shared Blind Spot when wrong option has >= 50% but only 1 high confidence (Knowledge Gap if correct member is medium/high)", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "high"),
        sub("u2", "B", "medium"),
        sub("u3", "B", "low"),
        sub("u4", "A", "high"),
      ],
      "A"
    );
    expect(res.classification).toBe("knowledge_gap");
    expect(res.dominantMisconceptionOption).toBe("B");
  });

  it("13. NOT Shared Blind Spot when wrong option has >= 50% and 0 high confidence, and correct member is low -> Split Understanding", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "medium"),
        sub("u2", "B", "medium"),
        sub("u3", "A", "low"),
      ],
      "A"
    );
    expect(res.classification).toBe("split_understanding");
  });

  it("14. Split Understanding: 3 submissions covering 3 distinct options (A, B, C) even with one confident correct", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "A", "high"), sub("u2", "B", "medium"), sub("u3", "C", "low")],
      "A"
    );
    expect(res.classification).toBe("split_understanding");
  });

  it("15. Split Understanding: 4 submissions covering all 4 options", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "A", "high"),
        sub("u2", "B", "high"),
        sub("u3", "C", "high"),
        sub("u4", "D", "high"),
      ],
      "A"
    );
    expect(res.classification).toBe("split_understanding");
  });

  it("16. Split Understanding: 4 submissions across 2 wrong options (2 B, 2 C) with 1 high each (neither has 2 high)", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "high"),
        sub("u2", "B", "low"),
        sub("u3", "C", "high"),
        sub("u4", "C", "medium"),
      ],
      "A"
    );
    expect(res.classification).toBe("split_understanding");
  });

  it("17. Split Understanding: 2 options (A and B), 1 correct with LOW confidence, 2 wrong with medium/low", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "A", "low"), sub("u2", "B", "medium"), sub("u3", "B", "low")],
      "A"
    );
    expect(res.classification).toBe("split_understanding");
    expect(res.fragileSubmissionUserIds).toEqual(["u1", "u3"]);
  });

  it("18. Knowledge Gap: 3 submissions, 2 correct (high, medium) and 1 wrong (medium)", () => {
    const res = classifyFaultLineRound(
      [sub("u1", "A", "high"), sub("u2", "A", "medium"), sub("u3", "D", "medium")],
      "A"
    );
    expect(res.classification).toBe("knowledge_gap");
    expect(res.accuracy).toBeCloseTo(2 / 3);
    expect(res.dominantMisconceptionOption).toBe("D");
  });

  it("19. Knowledge Gap: 4 submissions, 1 correct (medium) and 3 wrong (all B, 1 high, 2 medium)", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "A", "medium"),
        sub("u2", "B", "high"),
        sub("u3", "B", "medium"),
        sub("u4", "B", "medium"),
      ],
      "A"
    );
    expect(res.classification).toBe("knowledge_gap");
  });

  it("20. Knowledge Gap: 4 submissions, 3 correct (2 high, 1 low) and 1 wrong (high)", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "C", "high"),
        sub("u2", "C", "high"),
        sub("u3", "C", "low"),
        sub("u4", "A", "high"),
      ],
      "C"
    );
    expect(res.classification).toBe("knowledge_gap");
    expect(res.individualFragileCount).toBe(1);
    expect(res.fragileSubmissionUserIds).toEqual(["u3"]);
  });

  it("21. Shared Blind Spot: 5 submissions, 2 pick wrong D with high confidence (40% < 50%) -> NOT blind spot", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "D", "high"),
        sub("u2", "D", "high"),
        sub("u3", "A", "high"),
        sub("u4", "A", "medium"),
        sub("u5", "A", "medium"),
      ],
      "A"
    );
    expect(res.classification).toBe("knowledge_gap");
  });

  it("22. Shared Blind Spot: 6 submissions, 3 pick wrong D with 2 high + 1 low (50%) -> Shared Blind Spot", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "D", "high"),
        sub("u2", "D", "high"),
        sub("u3", "D", "low"),
        sub("u4", "A", "high"),
        sub("u5", "A", "high"),
        sub("u6", "A", "high"),
      ],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
  });

  it("23. Individual fragile flags are tracked independently even during Shared Blind Spot", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "B", "high"),
        sub("u2", "B", "high"),
        sub("u3", "A", "low"),
        sub("u4", "B", "low"),
      ],
      "A"
    );
    expect(res.classification).toBe("shared_blind_spot");
    expect(res.fragileSubmissionUserIds).toEqual(["u3", "u4"]);
    expect(res.individualFragileCount).toBe(2);
  });

  it("24. Option counts and confidence counts sum accurately", () => {
    const res = classifyFaultLineRound(
      [
        sub("u1", "A", "high"),
        sub("u2", "B", "medium"),
        sub("u3", "C", "low"),
        sub("u4", "D", "high"),
      ],
      "B"
    );
    expect(res.optionCounts).toEqual({ A: 1, B: 1, C: 1, D: 1 });
    expect(res.confidenceCounts).toEqual({ low: 1, medium: 1, high: 2 });
    expect(res.distinctOptionCount).toBe(4);
    expect(res.correctCount).toBe(1);
  });
});
