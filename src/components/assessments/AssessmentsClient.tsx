"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Sparkles,
  Plus,
  Play,
  ShieldCheck,
  Loader2,
  ArrowRight,
  FilePlus2,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { ClientQuestion, OptionId } from "@/types/domain";

interface RoundSummary {
  id: string;
  topic_id: string;
  state: string;
  created_at: string;
  hasTwin: boolean;
  topicTitle: string;
}

export function AssessmentsClient({
  squadId,
  topics,
  initialQuestions,
  initialRounds,
}: {
  squadId: string;
  topics: Array<{ id: string; title: string }>;
  initialQuestions: ClientQuestion[];
  initialRounds: RoundSummary[];
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [questions, setQuestions] =
    useState<ClientQuestion[]>(initialQuestions);
  const [rounds] = useState<RoundSummary[]>(initialRounds);

  // Bloom prepare questions state
  const [prepTopicId, setPrepTopicId] = useState(topics[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [preparing, setPreparing] = useState(false);

  // Manual fallback question state
  const [showManualForm, setShowManualForm] = useState(false);
  const [mTopicId, setMTopicId] = useState(topics[0]?.id ?? "");
  const [mQuestionText, setMQuestionText] = useState("");
  const [mOptA, setMOptA] = useState("");
  const [mOptB, setMOptB] = useState("");
  const [mOptC, setMOptC] = useState("");
  const [mOptD, setMOptD] = useState("");
  const [mCorrect, setMCorrect] = useState<OptionId>("A");
  const [mExplanation, setMExplanation] = useState("");
  const [includeTwin, setIncludeTwin] = useState(true);
  const [tQuestionText, setTQuestionText] = useState("");
  const [tOptA, setTOptA] = useState("");
  const [tOptB, setTOptB] = useState("");
  const [tOptC, setTOptC] = useState("");
  const [tOptD, setTOptD] = useState("");
  const [tCorrect, setTCorrect] = useState<OptionId>("B");
  const [tExplanation, setTExplanation] = useState("");
  const [creatingManual, setCreatingManual] = useState(false);
  const [startingRoundId, setStartingRoundId] = useState<string | null>(null);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const handlePrepareWithBloom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prepTopicId) {
      pushToast("Create at least one topic first.", "error");
      return;
    }
    setPreparing(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/questions/prepare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId: prepTopicId,
          count: 1,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(
          data.error ?? "Question preparation failed verification.",
          "error"
        );
        return;
      }

      const newQ = data.results?.[0]?.originalQuestion;
      if (newQ) {
        setQuestions((prev) => [newQ, ...prev]);
      }
      if (newQ?.verification_status === "needs_review") {
        pushToast("Saved for review. The generator and verifier chose different answers.", "info");
        return;
      }
      pushToast(
        "Bloom generated & independently verified a question pair (original + twin)!",
        "success"
      );
    } finally {
      setPreparing(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTopicId) {
      pushToast("Select a topic first.", "error");
      return;
    }
    setCreatingManual(true);
    try {
      const payload: Record<string, unknown> = {
        topicId: mTopicId,
        questionText: mQuestionText,
        options: [
          { id: "A", text: mOptA },
          { id: "B", text: mOptB },
          { id: "C", text: mOptC },
          { id: "D", text: mOptD },
        ],
        correctOptionId: mCorrect,
        explanation: mExplanation,
        difficulty: "medium",
      };

      if (includeTwin && tQuestionText.trim()) {
        payload.twinQuestion = {
          questionText: tQuestionText,
          options: [
            { id: "A", text: tOptA },
            { id: "B", text: tOptB },
            { id: "C", text: tOptC },
            { id: "D", text: tOptD },
          ],
          correctOptionId: tCorrect,
          explanation: tExplanation,
        };
      }

      const res = await fetch(`/api/squads/${squadId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Failed to save question", "error");
        return;
      }

      setQuestions((prev) => [data.question, ...prev]);
      setShowManualForm(false);
      setMQuestionText("");
      setMOptA("");
      setMOptB("");
      setMOptC("");
      setMOptD("");
      setMExplanation("");
      setTQuestionText("");
      pushToast("Question added to squad pool!", "success");
    } finally {
      setCreatingManual(false);
    }
  };

  const handleStartRound = async (question: ClientQuestion) => {
    setStartingRoundId(question.id);
    try {
      const res = await fetch(`/api/squads/${squadId}/rounds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId: question.topic_id,
          questionId: question.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Could not start round", "error");
        return;
      }
      pushToast("FaultLine round started!", "success");
      router.push(`/squads/${squadId}/rounds/${data.round.id}`);
    } finally {
      setStartingRoundId(null);
    }
  };

  return (
    <div className="space-y-6">
      {topics.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Add at least one syllabus topic in the{" "}
          <Link
            href={`/squads/${squadId}/topics`}
            className="font-bold underline"
          >
            Topics tab
          </Link>{" "}
          before preparing questions or starting an assessment round.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-base font-bold text-[#102A42]">
              Prepare Verified Questions (Bloom RAG)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#163B57]">
            Bloom generates an original + twin question grounded in your PDFs, then an independent verifier solves it without seeing the answer key.
          </p>

          <form onSubmit={handlePrepareWithBloom} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={prepTopicId}
                onChange={(e) => setPrepTopicId(e.target.value)}
                disabled={topics.length === 0}
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as "easy" | "medium" | "hard")
                }
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={preparing || topics.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
            >
              {preparing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating & Verifying...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" /> Prepare Verified Question Pair
                </>
              )}
            </button>
          </form>
        </div>

        <div className="card-surface flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-2">
              <FilePlus2 className="h-4 w-4 text-[#299A78]" />
              <h2 className="text-base font-bold text-[#102A42]">
                Manual Question Creation (Fallback)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#163B57]">
              Create diagnostic MCQs + Twin Questions directly with protected server-side answer keys—zero AI latency required.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled={topics.length === 0}
              onClick={() => setShowManualForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-4 py-2 text-xs font-semibold text-[#102A42] hover:bg-white disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {showManualForm ? "Hide Manual Form" : "Create Manual Question"}
            </button>
          </div>
        </div>
      </div>

      {showManualForm && (
        <form
          onSubmit={handleCreateManual}
          className="card-surface space-y-4 border-[#299A78]/40 p-5"
        >
          <h3 className="text-base font-bold text-[#102A42]">
            New Manual Question (Answer key stored in server-only RLS table)
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#163B57]">
                Topic
              </label>
              <select
                value={mTopicId}
                onChange={(e) => setMTopicId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#163B57]">
                Correct Option
              </label>
              <select
                value={mCorrect}
                onChange={(e) => setMCorrect(e.target.value as OptionId)}
                className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
              >
                <option value="A">Option A</option>
                <option value="B">Option B</option>
                <option value="C">Option C</option>
                <option value="D">Option D</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#163B57]">
              Question Text
            </label>
            <textarea
              required
              rows={2}
              value={mQuestionText}
              onChange={(e) => setMQuestionText(e.target.value)}
              placeholder="Which Coffman condition is broken if a process releases held resources before requesting new ones?"
              className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-2.5 text-sm"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              placeholder="Option A"
              value={mOptA}
              onChange={(e) => setMOptA(e.target.value)}
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Option B"
              value={mOptB}
              onChange={(e) => setMOptB(e.target.value)}
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Option C"
              value={mOptC}
              onChange={(e) => setMOptC(e.target.value)}
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Option D"
              value={mOptD}
              onChange={(e) => setMOptD(e.target.value)}
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#163B57]">
              Explanation (revealed only after locking)
            </label>
            <textarea
              required
              rows={2}
              value={mExplanation}
              onChange={(e) => setMExplanation(e.target.value)}
              placeholder="Hold and Wait requires a process to hold at least one resource while waiting for another."
              className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-2.5 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#102A42]">
            <input
              type="checkbox"
              checked={includeTwin}
              onChange={(e) => setIncludeTwin(e.target.checked)}
            />
            Attach Post-Discussion Twin Question (Recommended)
          </label>

          {includeTwin && (
            <div className="space-y-3 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4">
              <p className="text-xs font-bold text-[#6D4AFF]">
                Twin Question (Post-Discussion Retest)
              </p>
              <textarea
                rows={2}
                value={tQuestionText}
                onChange={(e) => setTQuestionText(e.target.value)}
                placeholder="Twin scenario testing the same concept..."
                className="w-full rounded-xl border border-[#E8EEF2] bg-white p-2.5 text-xs"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  placeholder="Twin Option A"
                  value={tOptA}
                  onChange={(e) => setTOptA(e.target.value)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs"
                />
                <input
                  placeholder="Twin Option B"
                  value={tOptB}
                  onChange={(e) => setTOptB(e.target.value)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs"
                />
                <input
                  placeholder="Twin Option C"
                  value={tOptC}
                  onChange={(e) => setTOptC(e.target.value)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs"
                />
                <input
                  placeholder="Twin Option D"
                  value={tOptD}
                  onChange={(e) => setTOptD(e.target.value)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                <select
                  value={tCorrect}
                  onChange={(e) => setTCorrect(e.target.value as OptionId)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="A">Correct: A</option>
                  <option value="B">Correct: B</option>
                  <option value="C">Correct: C</option>
                  <option value="D">Correct: D</option>
                </select>
                <input
                  placeholder="Twin explanation..."
                  value={tExplanation}
                  onChange={(e) => setTExplanation(e.target.value)}
                  className="rounded-lg border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={creatingManual}
            className="rounded-xl bg-[#299A78] px-5 py-2 text-xs font-semibold text-white hover:bg-[#238365] disabled:opacity-50"
          >
            {creatingManual ? "Saving..." : "Save to Question Pool"}
          </button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-[#102A42]">
            Question Pool ({questions.length})
          </h2>
          {questions.length === 0 ? (
            <p className="mt-3 text-sm text-[#163B57]">
              No questions prepared yet. Generate a verified pair with Bloom or create one manually above.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#6D4AFF] border border-[#E8EEF2]">
                        {topicMap.get(q.topic_id) ?? "Topic"}
                      </span>
                      {q.verification_status === "needs_review" ? (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                          Needs review
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#76E7BE]/30 px-2 py-0.5 text-[11px] font-semibold text-[#102A42]">
                          <ShieldCheck className="h-3 w-3 text-[#299A78]" />
                          {q.verification_status}
                        </span>
                      )}
                      {q.twin_question_id && q.verification_status !== "needs_review" && (
                        <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-[#6D4AFF]">
                          + Twin Ready
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={startingRoundId === q.id || q.verification_status === "needs_review"}
                      onClick={() => handleStartRound(q)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#102A42] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163B57] disabled:opacity-50"
                    >
                      <Play className="h-3 w-3" />
                      {startingRoundId === q.id
                        ? "Starting..."
                        : "Start Round"}
                    </button>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-[#102A42]">
                    {q.question_text}
                  </p>
                  {q.source_page && (
                    <p className="mt-1 text-[11px] text-[#163B57]">
                      Source Citation: Page {q.source_page}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-[#102A42]">
            Active & Past Rounds ({rounds.length})
          </h2>
          {rounds.length === 0 ? (
            <p className="mt-3 text-xs text-[#163B57]">
              Start a question round to invite squad members to answer privately.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {rounds.map((r) => (
                <Link
                  key={r.id}
                  href={`/squads/${squadId}/rounds/${r.id}`}
                  className="block rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3.5 hover:border-[#6D4AFF]/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#102A42]">
                      {r.topicTitle}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#6D4AFF] border border-[#E8EEF2]">
                      {r.state.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#163B57]">
                    <span>{new Date(r.created_at).toLocaleString()}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF]">
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
