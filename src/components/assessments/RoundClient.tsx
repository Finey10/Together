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
    if (data.round.state === "closed") return;

    const interval = setInterval(() => {
      void refreshRound();
    }, 3500);

    return () => {
      clearInterval(interval);
    };
  }, [data.round.state, refreshRound]);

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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD0C0] pb-4 dark:border-[#F4B37D]/20">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C97F49] dark:text-[#F4B37D]">
              {stageLabel} — Anonymous FaultLine Reveal
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold uppercase text-[#2C1E15] dark:font-editorial dark:text-xl dark:text-[#F7EDE2]">
              Group Diagnostic Results ({aggregate.valid_submission_count}{" "}
              submissions)
            </h3>
          </div>
          <ClassificationBadge classification={aggregate.classification} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-2xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80">
            <p className="mb-3 text-[11px] font-extrabold uppercase text-[#2C1E15] dark:text-[#F7EDE2]">
              Anonymous Answer Distribution (Correct: Option{" "}
              {aggregate.correct_option_id})
            </p>
            <div className="h-52 w-full rounded-xl bg-[#FFFBF6] p-2 dark:bg-[#140E09]">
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
                            ? "#2C7A62"
                            : entry.option ===
                              aggregate.dominant_misconception_option
                            ? "#C53030"
                            : "#7A7FB8"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#2C1E15] dark:text-[#F7EDE2]">
              <span className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-0.5 dark:border-[#F4B37D]/25 dark:bg-[#241912]">
                Confidence — High:{" "}
                <strong>{aggregate.confidence_counts.high ?? 0}</strong>
              </span>
              <span className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-0.5 dark:border-[#F4B37D]/25 dark:bg-[#241912]">
                Medium: <strong>{aggregate.confidence_counts.medium ?? 0}</strong>
              </span>
              <span className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-0.5 dark:border-[#F4B37D]/25 dark:bg-[#241912]">
                Low: <strong>{aggregate.confidence_counts.low ?? 0}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {mySub && (
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  mySub.selected_option_id === aggregate.correct_option_id
                    ? "border-[#9FD0BF] bg-[#E3F1EC] text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#172C24] dark:text-[#76E7BE]"
                    : "border-[#EAB8B8] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/30 dark:bg-[#361A18] dark:text-[#FCA5A5]"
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
                  <p className="mt-1 font-medium text-[#9A581B] dark:text-[#F4B37D]">
                    Personal Fragile Flag: You marked Low confidence—review the
                    source explanation below so this stays solid on exam day.
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]">
              <p className="text-[11px] font-extrabold uppercase text-[#1F5E4B] dark:text-[#76E7BE]">
                Verified Source Explanation
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#2C1E15] dark:text-[#F7EDE2]">
                {explanation ?? "No explanation recorded."}
              </p>
              {question.source_page && (
                <p className="mt-2 rounded-lg bg-[#FAF4EC] p-2.5 text-xs text-[#786252] dark:bg-[#241912] dark:text-[#C2AE9D]">
                  <strong className="text-[#2C1E15] dark:text-[#F7EDE2]">
                    Source ({data.sourceDocumentName ?? "Uploaded PDF"}, Page{" "}
                    {question.source_page}):
                  </strong>{" "}
                  {question.source_quote
                    ? `"${question.source_quote}"`
                    : "Cited from page."}
                </p>
              )}
            </div>

            <div className="card-steel p-4 text-xs">
              <p className="font-extrabold uppercase tracking-wide text-[#2C1E15] dark:text-[#F4B37D]">
                Recommended Next Learning Activity
              </p>
              <p className="mt-1 text-[#2C1E15]/90 dark:text-[#F7EDE2]">
                {aggregate.recommended_activity}
              </p>
            </div>
          </div>
        </div>

        {misconceptions && Object.keys(misconceptions).length > 0 && (
          <div className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80">
            <p className="text-[11px] font-extrabold uppercase text-[#786252] dark:text-[#C2AE9D]">
              Option-by-Option Misconception Guide
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {question.options.map((opt) => (
                <div
                  key={opt.id}
                  className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-2.5 text-xs dark:border-[#F4B37D]/15 dark:bg-[#241912]"
                >
                  <span className="font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                    {opt.id}) {opt.text}
                  </span>
                  {misconceptions[opt.id] && (
                    <p className="mt-1 text-[#786252] dark:text-[#C2AE9D]">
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
      <div className="card-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill-steel px-3 py-0.5 text-[11px] font-extrabold uppercase">
              {data.topic?.title ?? "Topic"}
            </span>
            <span className="rounded-full border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-0.5 text-[11px] font-bold uppercase text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]">
              State: {state.replaceAll("_", " ")}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-extrabold uppercase text-[#2C1E15] dark:font-editorial dark:text-2xl dark:text-[#F7EDE2]">
            {activeStage === "twin"
              ? "Twin Question Check (Post-Discussion)"
              : "FaultLine Private Assessment"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refreshRound()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-4 py-2 text-xs font-bold text-[#2C1E15] hover:bg-[#FAF4EC] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sync
          </button>

          {state === "open" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("locked")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E15] px-4 py-2 text-xs font-extrabold uppercase text-[#FAF4EC] hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
            >
              <Lock className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />{" "}
              Lock Round
            </button>
          )}

          {state === "locked" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("revealed")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D49664] bg-[#F4B37D] px-4 py-2 text-xs font-extrabold uppercase text-[#2C1E15] hover:bg-[#EAA36A] disabled:opacity-50 dark:text-[#1B120C]"
            >
              <Eye className="h-3.5 w-3.5" /> Reveal & Classify
            </button>
          )}

          {state === "revealed" && data.round.twin_question_id && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_open")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3C437A] px-4 py-2 text-xs font-extrabold uppercase text-[#F7EDE2] hover:bg-[#2E3463] disabled:opacity-50"
            >
              <ArrowRight className="h-3.5 w-3.5 text-[#F4B37D]" /> Start Twin
              Question
            </button>
          )}

          {(state === "revealed" || state === "twin_revealed") && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("closed")}
              className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-4 py-2 text-xs font-bold text-[#786252] hover:bg-[#FAF4EC] dark:border-[#F4B37D]/20 dark:bg-[#241912] dark:text-[#C2AE9D]"
            >
              Close Round
            </button>
          )}

          {state === "twin_open" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_locked")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E15] px-4 py-2 text-xs font-extrabold uppercase text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C]"
            >
              <Lock className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />{" "}
              Lock Twin
            </button>
          )}

          {state === "twin_locked" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("twin_revealed")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D49664] bg-[#F4B37D] px-4 py-2 text-xs font-extrabold uppercase text-[#2C1E15] hover:bg-[#EAA36A] dark:text-[#1B120C]"
            >
              <Eye className="h-3.5 w-3.5" /> Reveal Twin Results
            </button>
          )}
        </div>
      </div>

      {state !== "closed" && (
        <div className="card-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD0C0] pb-3 dark:border-[#F4B37D]/20">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
              <Clock className="h-3.5 w-3.5 text-[#C97F49] dark:text-[#F4B37D]" />
              Live Submission Progress: {activeSubCount} of{" "}
              {data.squadMemberCount} members submitted
            </span>
            <span className="text-xs font-medium text-[#786252] dark:text-[#C2AE9D]">
              Answers & keys remain strictly sealed until server reveal
            </span>
          </div>

          <h3 className="mt-4 text-lg font-extrabold leading-snug text-[#2C1E15] dark:text-[#F7EDE2]">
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
                          ? "border-[#D49664] bg-[#F4B37D]/25 ring-2 ring-[#F4B37D]/30 dark:border-[#F4B37D] dark:bg-[#362519]"
                          : "border-[#DFD0C0] bg-[#FAF4EC]/80 hover:bg-white dark:border-[#F4B37D]/20 dark:bg-[#19120D] dark:hover:bg-[#241912]"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          chosen
                            ? "bg-[#2C1E15] text-[#FAF4EC] dark:bg-[#F4B37D] dark:text-[#1B120C]"
                            : "border border-[#DFD0C0] bg-[#FFFBF6] text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="font-semibold text-[#2C1E15] dark:text-[#F7EDE2]">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                  How confident are you in this answer?
                </p>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {(["low", "medium", "high"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setConfidence(lvl)}
                      className={`rounded-full border px-3 py-2.5 text-xs font-extrabold uppercase tracking-wide transition-all ${
                        confidence === lvl
                          ? "border-[#2C1E15] bg-[#2C1E15] text-[#FAF4EC] dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C]"
                          : "border-[#DFD0C0] bg-[#FAF4EC] text-[#786252] hover:bg-white hover:text-[#2C1E15] dark:border-[#F4B37D]/20 dark:bg-[#19120D] dark:text-[#C2AE9D] dark:hover:bg-white/10 dark:hover:text-[#F7EDE2]"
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
                className="w-full rounded-full bg-[#2C1E15] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
              >
                {submitting
                  ? "Submitting privately..."
                  : "Submit Private Answer & Confidence"}
              </button>
            </form>
          ) : (
            <div className="mt-5 rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80">
              {myActiveSub ? (
                <div className="flex items-center gap-2.5 text-sm font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                  <CheckCircle2 className="h-5 w-5 text-[#1F5E4B] dark:text-[#76E7BE]" />
                  <span>
                    Your private submission is recorded: Option{" "}
                    {myActiveSub.selected_option_id} ({myActiveSub.confidence}{" "}
                    confidence).
                  </span>
                </div>
              ) : (
                <p className="text-sm font-medium text-[#786252] dark:text-[#C2AE9D]">
                  This stage is no longer accepting new submissions.
                </p>
              )}
              {(state === "open" || state === "twin_open") && (
                <p className="mt-1.5 text-xs text-[#786252] dark:text-[#C2AE9D]">
                  Waiting for teammates to submit. Once everyone has answered,
                  click <strong>Lock Round</strong> and then{" "}
                  <strong>Reveal & Classify</strong>.
                </p>
              )}
              {(state === "locked" || state === "twin_locked") && (
                <p className="mt-1.5 text-xs font-bold text-[#C97F49] dark:text-[#F4B37D]">
                  Round is atomically locked. Click Reveal above to compute the
                  anonymous FaultLine classification.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {data.revealed.original &&
        renderRevealedPanel(
          "Stage 1 (Original Question)",
          data.originalQuestion,
          data.revealed.original,
          data.mySubmissions.original
        )}

      {data.revealed.twin &&
        data.twinQuestion &&
        renderRevealedPanel(
          "Stage 2 (Post-Discussion Twin Question)",
          data.twinQuestion,
          data.revealed.twin,
          data.mySubmissions.twin
        )}

      {(data.revealed.original || data.revealed.twin) && (
        <div className="card-charcoal flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F4B37D]" />
            <div>
              <p className="text-sm font-extrabold uppercase">
                Ready to resolve misconceptions together?
              </p>
              <p className="text-xs text-[#D7D9F2]">
                Ask Bloom to pull the exact PDF passage and propose a shared
                Resolution Note before answering the Twin Question.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href={`/squads/${squadId}/bloom?topicId=${data.topic?.id ?? ""}&roundId=${roundId}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4B37D] px-4 py-2 text-xs font-extrabold uppercase text-[#1B120C] hover:bg-[#F7C395]"
            >
              <Sparkles className="h-3.5 w-3.5" /> Ask Bloom
            </Link>
            <Link
              href={`/squads/${squadId}/notes`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase text-[#F7EDE2] hover:bg-white/20"
            >
              <BookOpen className="h-3.5 w-3.5" /> Resolution Notes
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
