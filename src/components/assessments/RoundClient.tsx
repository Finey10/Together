"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Lock,
  Eye,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  BookOpen,
  RefreshCw,
  ArrowRight,
  Clock,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { doc, onSnapshot } from "firebase/firestore";
import {
  getFirebaseDb,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { useToast } from "@/components/ui/ToastProvider";
import { ClassificationBadge } from "@/components/ui/StatusBadges";
import type {
  ClientQuestion,
  ConfidenceLevel,
  FaultLineClassification,
  OptionId,
  QuestionStage,
  RoundState,
} from "@/types/domain";

interface RoundAggregatePayload {
  option_counts: Record<OptionId, number>;
  confidence_counts: Record<ConfidenceLevel, number>;
  valid_submission_count: number;
  classification: FaultLineClassification;
  correct_option_id: OptionId;
  dominant_misconception_option: OptionId | null;
  recommended_activity: string;
}

interface RevealedStagePayload {
  aggregate: RoundAggregatePayload;
  explanation: string | null;
  misconceptions: Record<string, string> | null;
  isCurrentUserFragile: boolean;
}

interface RoundPayload {
  round: {
    id: string;
    state: RoundState;
    twin_question_id: string | null;
  };
  topic: {
    id: string;
    title: string;
    status: string;
    post_discussion_improved: boolean;
  } | null;
  squadMemberCount: number;
  originalQuestion: ClientQuestion;
  twinQuestion: ClientQuestion | null;
  sourceDocumentName: string | null;
  mySubmissions: {
    original: {
      selected_option_id: OptionId;
      confidence: ConfidenceLevel;
    } | null;
    twin: {
      selected_option_id: OptionId;
      confidence: ConfidenceLevel;
    } | null;
  };
  submissionCounts: {
    original: number;
    twin: number;
  };
  revealed: {
    original: RevealedStagePayload | null;
    twin: RevealedStagePayload | null;
  };
}

export function RoundClient({
  squadId,
  roundId,
  initialData,
}: {
  squadId: string;
  roundId: string;
  initialData: RoundPayload;
}) {
  const { pushToast } = useToast();
  const [data, setData] = useState<RoundPayload>(initialData);
  const [selectedOption, setSelectedOption] = useState<OptionId | null>(null);
  const [confidence, setConfidence] = useState<ConfidenceLevel>("medium");
  const [submitting, setSubmitting] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const refreshRound = useCallback(async () => {
    const res = await fetch(`/api/squads/${squadId}/rounds/${roundId}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const next = (await res.json()) as RoundPayload;
      setData(next);
    }
  }, [squadId, roundId]);

  useEffect(() => {
    let unsub: (() => void) | undefined;

    if (isFirebaseClientConfigured()) {
      try {
        const db = getFirebaseDb();
        unsub = onSnapshot(
          doc(db, "quiz_rounds", roundId),
          () => {
            void refreshRound();
          },
          () => {
            // Polling fallback below keeps state synced if Firestore client auth isn't hydrated
          }
        );
      } catch {
        // Ignore
      }
    }

    // Poll gently while open/locked so anonymous submission progress stays fresh across sessions
    const interval = setInterval(() => {
      if (
        data.round.state === "open" ||
        data.round.state === "twin_open" ||
        data.round.state === "locked" ||
        data.round.state === "twin_locked"
      ) {
        void refreshRound();
      }
    }, 4500);

    return () => {
      clearInterval(interval);
      unsub?.();
    };
  }, [roundId, data.round.state, refreshRound]);

  const state = data.round.state;
  const activeStage: QuestionStage =
    state === "twin_open" ||
    state === "twin_locked" ||
    state === "twin_revealed"
      ? "twin"
      : "original";

  const activeQuestion =
    activeStage === "twin" && data.twinQuestion
      ? data.twinQuestion
      : data.originalQuestion;

  const myActiveSub =
    activeStage === "twin"
      ? data.mySubmissions.twin
      : data.mySubmissions.original;

  const activeSubCount =
    activeStage === "twin"
      ? data.submissionCounts.twin
      : data.submissionCounts.original;

  const isAccepting = state === "open" || state === "twin_open";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOption) {
      pushToast("Select an answer option before submitting.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/squads/${squadId}/rounds/${roundId}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionStage: activeStage,
            selectedOptionId: selectedOption,
            confidence,
          }),
        }
      );
      const resData = await res.json();
      if (!res.ok) {
        pushToast(resData.error ?? "Submission failed", "error");
        return;
      }

      pushToast("Private answer sealed!", "success");
      setSelectedOption(null);
      await refreshRound();
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (targetState: RoundState) => {
    if (
      (targetState === "locked" || targetState === "twin_locked") &&
      activeSubCount < 3
    ) {
      const confirmed = window.confirm(
        `Only ${activeSubCount} submission(s) received so far (FaultLine requires >= 3 for full classification). Lock anyway?`
      );
      if (!confirmed) return;
    }

    setTransitioning(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/rounds/${roundId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetState }),
      });
      const resData = await res.json();
      if (!res.ok) {
        pushToast(resData.error ?? "State transition failed", "error");
        return;
      }
      setData(resData);
      setSelectedOption(null);
      pushToast(
        `Round moved to ${targetState.replaceAll("_", " ")}`,
        "success"
      );
    } finally {
      setTransitioning(false);
    }
  };

  const renderRevealedPanel = (
    stageLabel: string,
    question: ClientQuestion,
    revealed: RevealedStagePayload,
    mySub: { selected_option_id: OptionId; confidence: ConfidenceLevel } | null
  ) => {
    const { aggregate, explanation, misconceptions, isCurrentUserFragile } =
      revealed;
    const chartData = (["A", "B", "C", "D"] as const).map((opt) => ({
      option: opt,
      count: aggregate.option_counts[opt] ?? 0,
      isCorrect: opt === aggregate.correct_option_id,
    }));

    return (
      <div className="card-surface space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EEF2] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6D4AFF]">
              {stageLabel} — Anonymous FaultLine Reveal
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-[#102A42]">
              Group Diagnostic Results ({aggregate.valid_submission_count}{" "}
              submissions)
            </h3>
          </div>
          <ClassificationBadge classification={aggregate.classification} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4">
            <p className="mb-3 text-xs font-bold uppercase text-[#163B57]">
              Anonymous Answer Distribution (Correct: Option{" "}
              {aggregate.correct_option_id})
            </p>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="option" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.option}
                        fill={
                          entry.isCorrect
                            ? "#299A78"
                            : entry.option ===
                              aggregate.dominant_misconception_option
                            ? "#E11D48"
                            : "#6D4AFF"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#163B57]">
              <span>
                Confidence — High: <strong>{aggregate.confidence_counts.high ?? 0}</strong>
              </span>
              <span>
                Medium: <strong>{aggregate.confidence_counts.medium ?? 0}</strong>
              </span>
              <span>
                Low: <strong>{aggregate.confidence_counts.low ?? 0}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {mySub && (
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  mySub.selected_option_id === aggregate.correct_option_id
                    ? "border-[#299A78]/40 bg-[#76E7BE]/20 text-[#102A42]"
                    : "border-rose-200 bg-rose-50 text-rose-900"
                }`}
              >
                <p className="font-bold">
                  Your private answer: Option {mySub.selected_option_id} (
                  {mySub.confidence} confidence) —{" "}
                  {mySub.selected_option_id === aggregate.correct_option_id
                    ? "Correct"
                    : "Needs review"}
                </p>
                {isCurrentUserFragile && (
                  <p className="mt-1 font-medium text-amber-800">
                    Personal Fragile Flag: You marked Low confidence—review the source explanation below so this stays solid on exam day.
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-[#E8EEF2] bg-white p-4">
              <p className="text-xs font-bold uppercase text-[#299A78]">
                Verified Source Explanation
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#102A42]">
                {explanation ?? "No explanation recorded."}
              </p>
              {question.source_page && (
                <p className="mt-2 rounded-lg bg-[#F7F7FC] p-2.5 text-xs text-[#163B57]">
                  <strong>
                    Source ({data.sourceDocumentName ?? "Uploaded PDF"}, Page{" "}
                    {question.source_page}):
                  </strong>{" "}
                  {question.source_quote
                    ? `"${question.source_quote}"`
                    : "Cited from page."}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#6D4AFF]/25 bg-[#6D4AFF]/5 p-4 text-xs text-[#102A42]">
              <p className="font-bold text-[#6D4AFF]">
                Recommended Next Learning Activity
              </p>
              <p className="mt-1">{aggregate.recommended_activity}</p>
            </div>
          </div>
        </div>

        {misconceptions && Object.keys(misconceptions).length > 0 && (
          <div className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4">
            <p className="text-xs font-bold uppercase text-[#163B57]">
              Option-by-Option Misconception Guide
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {question.options.map((opt) => (
                <div
                  key={opt.id}
                  className="rounded-lg bg-white p-2.5 text-xs border border-[#E8EEF2]"
                >
                  <span className="font-bold text-[#102A42]">
                    {opt.id}) {opt.text}
                  </span>
                  {misconceptions[opt.id] && (
                    <p className="mt-1 text-[#163B57]">
                      {misconceptions[opt.id]}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Server State Machine Controls */}
      <div className="card-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#6D4AFF]/10 px-2.5 py-0.5 text-xs font-semibold text-[#6D4AFF]">
              {data.topic?.title ?? "Topic"}
            </span>
            <span className="rounded-md bg-[#F7F7FC] px-2.5 py-0.5 text-xs font-bold uppercase text-[#102A42] border border-[#E8EEF2]">
              State: {state.replaceAll("_", " ")}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-bold text-[#102A42]">
            {activeStage === "twin"
              ? "Twin Question Check (Post-Discussion)"
              : "FaultLine Private Assessment"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refreshRound()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EEF2] bg-white px-3 py-2 text-xs font-semibold text-[#163B57] hover:bg-[#F7F7FC]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sync
          </button>

          {state === "open" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("locked")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#102A42] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163B57] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" /> Lock Round
            </button>
          )}

          {state === "locked" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("revealed")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
            >
              <Eye className="h-3.5 w-3.5" /> Reveal & Classify
            </button>
          )}

          {state === "revealed" && data.round.twin_question_id && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_open")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#299A78] px-4 py-2 text-xs font-semibold text-white hover:bg-[#238365] disabled:opacity-50"
            >
              <ArrowRight className="h-3.5 w-3.5" /> Start Twin Question
            </button>
          )}

          {(state === "revealed" || state === "twin_revealed") && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("closed")}
              className="rounded-xl border border-[#E8EEF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#163B57] hover:bg-slate-50"
            >
              Close Round
            </button>
          )}

          {state === "twin_open" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_locked")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#102A42] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163B57]"
            >
              <Lock className="h-3.5 w-3.5" /> Lock Twin
            </button>
          )}

          {state === "twin_locked" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_revealed")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8]"
            >
              <Eye className="h-3.5 w-3.5" /> Reveal Twin Results
            </button>
          )}
        </div>
      </div>

      {/* Live Private Question & Submission Progress */}
      {state !== "closed" && (
        <div className="card-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF2] pb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163B57]">
              <Clock className="h-3.5 w-3.5 text-[#6D4AFF]" />
              Live Submission Progress: {activeSubCount} of{" "}
              {data.squadMemberCount} members submitted
            </span>
            <span className="text-xs font-medium text-slate-500">
              Answers & keys remain strictly sealed until server reveal
            </span>
          </div>

          <h3 className="mt-4 text-lg font-bold leading-snug text-[#102A42]">
            {activeQuestion.question_text}
          </h3>

          {isAccepting && !myActiveSub ? (
            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              <div className="grid gap-3">
                {activeQuestion.options.map((opt) => {
                  const chosen = selectedOption === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedOption(opt.id)}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left text-sm transition-all ${
                        chosen
                          ? "border-[#6D4AFF] bg-[#6D4AFF]/5 ring-2 ring-[#6D4AFF]/20"
                          : "border-[#E8EEF2] bg-[#F7F7FC] hover:bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          chosen
                            ? "bg-[#6D4AFF] text-white"
                            : "bg-white text-[#102A42] border border-[#E8EEF2]"
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="font-medium text-[#102A42]">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#163B57]">
                  How confident are you in this answer?
                </p>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {(["low", "medium", "high"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setConfidence(lvl)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold capitalize transition-all ${
                        confidence === lvl
                          ? "border-[#299A78] bg-[#76E7BE]/25 text-[#102A42]"
                          : "border-[#E8EEF2] bg-[#F7F7FC] text-[#163B57] hover:bg-white"
                      }`}
                    >
                      {lvl} Confidence
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedOption}
                className="w-full rounded-xl bg-[#6D4AFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
              >
                {submitting
                  ? "Submitting privately..."
                  : "Submit Private Answer & Confidence"}
              </button>
            </form>
          ) : (
            <div className="mt-5 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4">
              {myActiveSub ? (
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#102A42]">
                  <CheckCircle2 className="h-5 w-5 text-[#299A78]" />
                  <span>
                    Your private submission is recorded: Option{" "}
                    {myActiveSub.selected_option_id} ({myActiveSub.confidence}{" "}
                    confidence).
                  </span>
                </div>
              ) : (
                <p className="text-sm font-medium text-[#163B57]">
                  This stage is no longer accepting new submissions.
                </p>
              )}
              {(state === "open" || state === "twin_open") && (
                <p className="mt-1.5 text-xs text-[#163B57]">
                  Waiting for teammates to submit. Once everyone has answered, click{" "}
                  <strong>Lock Round</strong> and then{" "}
                  <strong>Reveal & Classify</strong>.
                </p>
              )}
              {(state === "locked" || state === "twin_locked") && (
                <p className="mt-1.5 text-xs text-[#6D4AFF] font-semibold">
                  Round is atomically locked. Click Reveal above to compute the anonymous FaultLine classification.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Revealed Original Stage */}
      {data.revealed.original &&
        renderRevealedPanel(
          "Stage 1 (Original Question)",
          data.originalQuestion,
          data.revealed.original,
          data.mySubmissions.original
        )}

      {/* Revealed Twin Stage */}
      {data.revealed.twin &&
        data.twinQuestion &&
        renderRevealedPanel(
          "Stage 2 (Post-Discussion Twin Question)",
          data.twinQuestion,
          data.revealed.twin,
          data.mySubmissions.twin
        )}

      {/* Resolution CTA bar after reveal */}
      {(data.revealed.original || data.revealed.twin) && (
        <div className="card-surface flex flex-col justify-between gap-4 border-[#6D4AFF]/30 bg-white p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#6D4AFF]" />
            <div>
              <p className="text-sm font-bold text-[#102A42]">
                Ready to resolve misconceptions together?
              </p>
              <p className="text-xs text-[#163B57]">
                Ask Bloom to pull the exact PDF passage and propose a shared Resolution Note before answering the Twin Question.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href={`/squads/${squadId}/bloom?topicId=${data.topic?.id ?? ""}&roundId=${roundId}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8]"
            >
              <Sparkles className="h-3.5 w-3.5" /> Ask Bloom
            </Link>
            <Link
              href={`/squads/${squadId}/notes`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-4 py-2 text-xs font-semibold text-[#102A42] hover:bg-white"
            >
              <BookOpen className="h-3.5 w-3.5" /> Resolution Notes
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
