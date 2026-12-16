"use client";

import { useState } from "react";
import {
  Sparkles,
  Send,
  BookOpen,
  Check,
  X,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { SourceReference } from "@/types/domain";

interface BloomInteractionRow {
  id: string;
  prompt: string;
  intent: string;
  response_text: string;
  sources: SourceReference[];
  proposal_id: string | null;
  created_at: string;
}

interface ProposalRow {
  id: string;
  action_type: string;
  summary: string;
  proposal_data: Record<string, unknown>;
  approval_status: "pending" | "approved" | "rejected";
  created_at: string;
}

export function BloomClient({
  squadId,
  topics,
  rounds,
  initialTopicId,
  initialRoundId,
  initialInteractions,
  initialProposals,
}: {
  squadId: string;
  topics: Array<{ id: string; title: string; status: string }>;
  rounds: Array<{ id: string; state: string; topicTitle: string }>;
  initialTopicId: string;
  initialRoundId: string;
  initialInteractions: BloomInteractionRow[];
  initialProposals: ProposalRow[];
}) {
  const { pushToast } = useToast();

  const [topicId, setTopicId] = useState(initialTopicId || topics[0]?.id || "");
  const [roundId, setRoundId] = useState(initialRoundId);
  const [operation, setOperation] = useState<
    | "auto"
    | "research"
    | "explain_misconception"
    | "propose_resolution"
    | "recommend_topic"
  >("auto");
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);

  const [interactions, setInteractions] =
    useState<BloomInteractionRow[]>(initialInteractions);
  const [proposals, setProposals] = useState<ProposalRow[]>(initialProposals);

  const refreshBloom = async () => {
    const res = await fetch(`/api/squads/${squadId}/bloom`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setInteractions(data.interactions ?? []);
      setProposals(data.proposals ?? []);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/bloom`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          topicId: topicId || null,
          roundId: roundId || null,
          operation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Bloom request failed", "error");
        return;
      }
      setPrompt("");
      await refreshBloom();
      pushToast(
        data.proposalId
          ? "Bloom responded and created a proposal for squad approval!"
          : "Bloom responded with verified source citations.",
        "success"
      );
    } finally {
      setRunning(false);
    }
  };

  const handleResolveProposal = async (
    proposalId: string,
    decision: "approved" | "rejected"
  ) => {
    const res = await fetch(
      `/api/squads/${squadId}/proposals/${proposalId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      pushToast(data.error ?? "Failed to resolve proposal", "error");
      return;
    }
    await refreshBloom();
    pushToast(
      decision === "approved"
        ? "Proposal approved and committed to squad workspace!"
        : "Proposal rejected.",
      decision === "approved" ? "success" : "info"
    );
  };

  const pendingProposals = proposals.filter(
    (p) => p.approval_status === "pending"
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div className="card-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              BLOOM — AI ORCHESTRATOR & COACH
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/35 dark:bg-[#172C24] dark:text-[#76E7BE]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Propose-Only & Source-Grounded
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
            Bloom routes your request through Knowledge Research, Learning
            Coach, and Citation Validation—and never publishes shared notes
            without your approval or reads open assessment keys.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              >
                <option value="">All Topics</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.status.replaceAll("_", " ")})
                  </option>
                ))}
              </select>

              <select
                value={roundId}
                onChange={(e) => setRoundId(e.target.value)}
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              >
                <option value="">No Round Context</option>
                {rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.topicTitle} ({r.state.replaceAll("_", " ")})
                  </option>
                ))}
              </select>

              <select
                value={operation}
                onChange={(e) =>
                  setOperation(
                    e.target.value as
                      | "auto"
                      | "research"
                      | "explain_misconception"
                      | "propose_resolution"
                      | "recommend_topic"
                  )
                }
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              >
                <option value="auto">Auto-Route Operation</option>
                <option value="explain_misconception">
                  Explain Misconception
                </option>
                <option value="propose_resolution">
                  Propose Resolution Note
                </option>
                <option value="research">Retrieve & Explain Sources</option>
                <option value="recommend_topic">Recommend Next Topic</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setPrompt(
                    "Explain the FaultLine misconception using our uploaded notes and draft a resolution note."
                  )
                }
                className="rounded-full border border-[#D49664] bg-[#F4B37D]/25 px-3 py-1 text-[11px] font-bold text-[#2C1E15] hover:bg-[#F4B37D]/45 dark:border-[#F4B37D]/35 dark:bg-[#2E2016] dark:text-[#F4B37D] dark:hover:bg-[#3D2B1D]"
              >
                Explain FaultLine misconception & draft note
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrompt("What topic should our squad study next?")
                }
                className="rounded-full border border-[#B4B7DE] bg-[#E8E7F5]/75 px-3 py-1 text-[11px] font-bold text-[#2C1E15] hover:bg-[#D7D8EF] dark:border-[#7A7FB8]/40 dark:bg-[#222544] dark:text-[#C5C8EC] dark:hover:bg-[#2D3158]"
              >
                Recommend next topic
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask Bloom to retrieve sources, explain a misconception, or propose a resolution note..."
                className="flex-1 rounded-full border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] placeholder:text-[#A18A77] focus:border-[#C97F49] focus:bg-[#FFFBF6] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
              <button
                type="submit"
                disabled={running || !prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Running...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 text-[#F4B37D] dark:text-[#1B120C]" />{" "}
                    Ask Bloom
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          {interactions.length === 0 ? (
            <div className="card-surface p-8 text-center text-xs text-[#786252] dark:text-[#C2AE9D]">
              No Bloom orchestrations run yet. Ask a question above to retrieve
              grounded passages from your squad’s PDFs.
            </div>
          ) : (
            interactions.map((item) => (
              <div key={item.id} className="card-surface space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#2C1E15] dark:text-[#F7EDE2]">
                    {item.prompt}
                  </p>
                  <span className="pill-steel shrink-0 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                    {item.intent.replaceAll("_", " ")}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#786252] dark:text-[#D5C3B3]">
                  {item.response_text}
                </p>

                {Array.isArray(item.sources) && item.sources.length > 0 && (
                  <div className="rounded-xl border border-[#D49664] bg-[#F4B37D]/20 p-3 dark:border-[#F4B37D]/35 dark:bg-[#2E2016]">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-[#2C1E15] dark:text-[#F4B37D]">
                      <BookOpen className="h-3.5 w-3.5" /> Retrieved & Validated
                      PDF Sources
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {item.sources.map((src, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-[#786252] dark:text-[#D5C3B3]"
                        >
                          <strong className="text-[#2C1E15] dark:text-[#F7EDE2]">
                            {src.fileName} (Page {src.pageNumber}):
                          </strong>{" "}
                          “{src.excerpt}”
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Pending Action Proposals Sidebar */}
      <div className="space-y-4">
        <div className="card-surface p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
            PENDING APPROVALS ({pendingProposals.length})
          </h2>
          <p className="mt-1.5 text-xs text-[#786252] dark:text-[#C2AE9D]">
            Bloom proposals never modify shared squad knowledge until a student
            explicitly approves them.
          </p>

          {proposals.length === 0 ? (
            <p className="mt-4 text-xs text-[#786252] dark:text-[#C2AE9D]">
              No proposals created yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {proposals.map((prop) => {
                const contentPreview =
                  typeof prop.proposal_data?.content === "string"
                    ? prop.proposal_data.content
                    : typeof prop.proposal_data?.rationale === "string"
                    ? prop.proposal_data.rationale
                    : typeof prop.proposal_data?.description === "string"
                    ? prop.proposal_data.description
                    : "";

                return (
                  <div
                    key={prop.id}
                    className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-3.5 text-xs dark:border-[#F4B37D]/20 dark:bg-[#19120D]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold uppercase text-[#2C1E15] dark:text-[#F4B37D]">
                        {prop.action_type.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          prop.approval_status === "approved"
                            ? "border-[#9FD0BF] bg-[#E3F1EC] text-[#1F5E4B] dark:border-[#76E7BE]/35 dark:bg-[#172C24] dark:text-[#76E7BE]"
                            : prop.approval_status === "rejected"
                            ? "border-[#EAB8B8] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/35 dark:bg-[#361A18] dark:text-[#FCA5A5]"
                            : "border-[#E8BF90] bg-[#FDF0DF] text-[#8E5322] dark:border-[#F4B37D]/40 dark:bg-[#382616] dark:text-[#F4B37D]"
                        }`}
                      >
                        {prop.approval_status}
                      </span>
                    </div>

                    <p className="mt-1.5 font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                      {prop.summary}
                    </p>
                    {contentPreview && (
                      <p className="mt-1 line-clamp-4 text-[#786252] dark:text-[#C2AE9D]">
                        {contentPreview}
                      </p>
                    )}

                    {prop.approval_status === "pending" && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveProposal(prop.id, "approved")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#2C1E15] px-2.5 py-1.5 font-bold text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveProposal(prop.id, "rejected")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#EAB8B8] bg-[#FBEAEA] px-2.5 py-1.5 font-bold text-[#9B2C2C] hover:bg-[#F5D6D6] dark:border-[#F87171]/35 dark:bg-[#361A18] dark:text-[#FCA5A5]"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
