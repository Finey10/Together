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

  const [prepTopicId, setPrepTopicId] = useState(topics[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [preparing, setPreparing] = useState(false);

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
        const detailMsg = Array.isArray(data.details)
          ? data.details.map((d: { path?: string; message?: string }) => `${d.path}: ${d.message}`).join("; ")
          : "";
        pushToast(
          detailMsg
            ? `${data.error}: ${detailMsg}`
            : data.error ?? "Question preparation failed verification.",
          "error"
        );
        return;
      }

      const newQ = data.results?.[0]?.originalQuestion;
      if (newQ) {
        setQuestions((prev) => [newQ, ...prev]);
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
        <div className="rounded-2xl border border-[#E8BF90] bg-[#FDF0DF] p-4 text-xs font-semibold text-[#9A581B] dark:border-[#F4B37D]/35 dark:bg-[#382616] dark:text-[#F4B37D]">
          Add at least one syllabus topic in the{" "}
          <Link
            href={`/squads/${squadId}/topics`}
            className="font-extrabold underline"
          >
            Topics tab
          </Link>{" "}
          before preparing questions or starting an assessment round.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            PREPARE VERIFIED QUESTIONS (BLOOM RAG)
          </span>
          <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
            Bloom generates an original + twin question grounded in your PDFs,
            then an independent verifier solves it without seeing the answer
            key.
          </p>

          <form onSubmit={handlePrepareWithBloom} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={prepTopicId}
                onChange={(e) => setPrepTopicId(e.target.value)}
                disabled={topics.length === 0}
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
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
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={preparing || topics.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
            >
              {preparing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating & Verifying...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />{" "}
                  Prepare Verified Question Pair
                </>
              )}
            </button>
          </form>
        </div>

        <div className="card-surface flex flex-col justify-between p-5">
          <div>
            <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <FilePlus2 className="h-3.5 w-3.5" />
              MANUAL QUESTION CREATION
            </span>
            <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
              Create diagnostic MCQs + Twin Questions directly with protected
              server-side answer keys—zero AI latency required.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled={topics.length === 0}
              onClick={() => setShowManualForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full border border-[#DFD0C0] bg-[#FAF4EC] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] transition hover:bg-[#F4B37D]/25 disabled:opacity-50 dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10"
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
          className="card-steel space-y-4 p-5"
        >
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#2C1E15] dark:text-[#F7EDE2]">
            New Manual Question (Answer key stored in server-only RLS table)
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#2C1E15] dark:text-[#C2AE9D]">
                Topic
              </label>
              <select
                value={mTopicId}
                onChange={(e) => setMTopicId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#2C1E15] dark:text-[#C2AE9D]">
                Correct Option
              </label>
              <select
                value={mCorrect}
                onChange={(e) => setMCorrect(e.target.value as OptionId)}
                className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
              >
                <option value="A">Option A</option>
                <option value="B">Option B</option>
                <option value="C">Option C</option>
                <option value="D">Option D</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#2C1E15] dark:text-[#C2AE9D]">
              Question Text
            </label>
            <textarea
              required
              rows={2}
              value={mQuestionText}
              onChange={(e) => setMQuestionText(e.target.value)}
              placeholder="Which Coffman condition is broken if a process releases held resources before requesting new ones?"
              className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-2.5 text-sm text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              placeholder="Option A"
              value={mOptA}
              onChange={(e) => setMOptA(e.target.value)}
              className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
            <input
              required
              placeholder="Option B"
              value={mOptB}
              onChange={(e) => setMOptB(e.target.value)}
              className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
            <input
              required
              placeholder="Option C"
              value={mOptC}
              onChange={(e) => setMOptC(e.target.value)}
              className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
            <input
              required
              placeholder="Option D"
              value={mOptD}
              onChange={(e) => setMOptD(e.target.value)}
              className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 text-xs dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#2C1E15] dark:text-[#C2AE9D]">
              Explanation (revealed only after locking)
            </label>
            <textarea
              required
              rows={2}
              value={mExplanation}
              onChange={(e) => setMExplanation(e.target.value)}
              placeholder="Hold and Wait requires a process to hold at least one resource while waiting for another."
              className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-2.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
            <input
              type="checkbox"
              checked={includeTwin}
              onChange={(e) => setIncludeTwin(e.target.checked)}
            />
            Attach Post-Discussion Twin Question (Recommended)
          </label>

          {includeTwin && (
            <div className="space-y-3 rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-4 dark:border-[#F4B37D]/25 dark:bg-[#19120D]">
              <p className="text-xs font-extrabold uppercase text-[#2C1E15] dark:text-[#F4B37D]">
                Twin Question (Post-Discussion Retest)
              </p>
              <textarea
                rows={2}
                value={tQuestionText}
                onChange={(e) => setTQuestionText(e.target.value)}
                placeholder="Twin scenario testing the same concept..."
                className="w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-2.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  placeholder="Twin Option A"
                  value={tOptA}
                  onChange={(e) => setTOptA(e.target.value)}
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                />
                <input
                  placeholder="Twin Option B"
                  value={tOptB}
                  onChange={(e) => setTOptB(e.target.value)}
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                />
                <input
                  placeholder="Twin Option C"
                  value={tOptC}
                  onChange={(e) => setTOptC(e.target.value)}
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                />
                <input
                  placeholder="Twin Option D"
                  value={tOptD}
                  onChange={(e) => setTOptD(e.target.value)}
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                <select
                  value={tCorrect}
                  onChange={(e) => setTCorrect(e.target.value as OptionId)}
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-2.5 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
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
                  className="rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={creatingManual}
            className="rounded-full bg-[#2C1E15] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C]"
          >
            {creatingManual ? "Saving..." : "Save to Question Pool"}
          </button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card-surface p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
            Question Pool ({questions.length})
          </h2>
          {questions.length === 0 ? (
            <p className="mt-3 text-xs text-[#786252] dark:text-[#C2AE9D]">
              No questions prepared yet. Generate a verified pair with Bloom or
              create one manually above.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-2.5 py-0.5 text-[11px] font-bold text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-white/10 dark:text-[#F7EDE2]">
                        {topicMap.get(q.topic_id) ?? "Topic"}
                      </span>
                      {q.verification_status === "needs_review" ? (
                        <span className="rounded-full border border-[#E8BF90] bg-[#FDF0DF] px-2.5 py-0.5 text-[11px] font-bold text-[#9A581B] dark:border-[#F4B37D]/45 dark:bg-[#382616] dark:text-[#F4B37D]">
                          Needs review
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#172C24] dark:text-[#76E7BE]">
                          <ShieldCheck className="h-3 w-3" />
                          {q.verification_status}
                        </span>
                      )}
                      {q.twin_question_id &&
                        q.verification_status !== "needs_review" && (
                          <span className="pill-steel px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                            + Twin Ready
                          </span>
                        )}
                    </div>

                    <button
                      type="button"
                      disabled={
                        startingRoundId === q.id ||
                        q.verification_status === "needs_review"
                      }
                      onClick={() => handleStartRound(q)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E15] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                    >
                      <Play className="h-3 w-3 text-[#F4B37D] dark:text-[#1B120C]" />
                      {startingRoundId === q.id
                        ? "Starting..."
                        : "Start Round"}
                    </button>
                  </div>
                  <p className="mt-2.5 text-sm font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                    {q.question_text}
                  </p>
                  {q.source_page && (
                    <p className="mt-1 text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                      Source Citation: Page {q.source_page}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
            ACTIVE & PAST ROUNDS ({rounds.length})
          </h2>
          {rounds.length === 0 ? (
            <p className="mt-3 text-xs text-[#786252] dark:text-[#C2AE9D]">
              Start a question round to invite squad members to answer
              privately.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {rounds.map((r) => (
                <Link
                  key={r.id}
                  href={`/squads/${squadId}/rounds/${r.id}`}
                  className="block rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-3.5 transition hover:border-[#2C1E15] dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80 dark:hover:border-[#F4B37D]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase text-[#2C1E15] dark:text-[#F7EDE2]">
                      {r.topicTitle}
                    </span>
                    <span className="rounded-full bg-[#F4B37D]/45 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#2C1E15] dark:bg-[#F4B37D]/20 dark:text-[#F4B37D]">
                      {r.state.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                    <span>{new Date(r.created_at).toLocaleString()}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#2C1E15] dark:text-[#F4B37D]">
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
