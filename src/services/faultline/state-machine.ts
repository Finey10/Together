import type { QuestionStage, RoundState } from "@/types/domain";

const VALID_TRANSITIONS: Record<RoundState, readonly RoundState[]> = {
  open: ["locked"],
  locked: ["revealed"],
  revealed: ["twin_open", "closed"],
  twin_open: ["twin_locked"],
  twin_locked: ["twin_revealed"],
  twin_revealed: ["closed"],
  closed: [],
};

export function canTransitionRoundState(
  from: RoundState,
  to: RoundState
): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function getAllowedNextStates(current: RoundState): readonly RoundState[] {
  return VALID_TRANSITIONS[current];
}

export function getActiveStageForState(state: RoundState): QuestionStage {
  if (
    state === "twin_open" ||
    state === "twin_locked" ||
    state === "twin_revealed"
  ) {
    return "twin";
  }
  return "original";
}

export function isStageAcceptingSubmissions(
  state: RoundState,
  stage: QuestionStage
): boolean {
  return (
    (stage === "original" && state === "open") ||
    (stage === "twin" && state === "twin_open")
  );
}

export function isStageRevealed(
  state: RoundState,
  stage: QuestionStage
): boolean {
  if (stage === "original") {
    return (
      state === "revealed" ||
      state === "twin_open" ||
      state === "twin_locked" ||
      state === "twin_revealed" ||
      state === "closed"
    );
  }
  return state === "twin_revealed" || state === "closed";
}
