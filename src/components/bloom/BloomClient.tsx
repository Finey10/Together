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
    "auto" | "research" | "explain_misconception" | "propose_resolution" | "recommend_topic"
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
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#102A42]">
                BLOOM — AI Orchestrator & Learning Coach
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#76E7BE]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#102A42]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#299A78]" />
              Propose-Only & Source-Grounded
            </span>
          </div>
          <p className="mt-1 text-xs text-[#163B57]">
            Bloom routes your request through Knowledge Research, Learning Coach, and Citation Validation—and never publishes shared notes without your approval or reads open assessment keys.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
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
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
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
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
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
                className="rounded-full border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-1 text-[11px] font-medium text-[#163B57] hover:bg-white"
              >
                Explain FaultLine misconception & draft note
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrompt("What topic should our squad study next?")
                }
                className="rounded-full border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-1 text-[11px] font-medium text-[#163B57] hover:bg-white"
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
                className="flex-1 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={running || !prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D4AFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Running...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" /> Ask Bloom
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          {interactions.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-[#163B57]">
              No Bloom orchestrations run yet. Ask a question above to retrieve grounded passages from your squad’s PDFs.
            </div>
          ) : (
            interactions.map((item) => (
              <div key={item.id} className="card-surface space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#102A42]">
                    {item.prompt}
                  </p>
                  <span className="shrink-0 rounded-full bg-[#6D4AFF]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#6D4AFF]">
                    {item.intent.replaceAll("_", " ")}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#163B57]">
                  {item.response_text}
                </p>

                {Array.isArray(item.sources) && item.sources.length > 0 && (
                  <div className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#102A42]">
                      <BookOpen className="h-3.5 w-3.5 text-[#299A78]" />{" "}
                      Retrieved & Validated PDF Sources
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {item.sources.map((src, idx) => (
                        <li key={idx} className="text-xs text-[#163B57]">
                          <strong className="text-[#102A42]">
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
          <h2 className="text-base font-bold text-[#102A42]">
            Pending Approvals ({pendingProposals.length})
          </h2>
          <p className="mt-1 text-xs text-[#163B57]">
            Bloom proposals never modify shared squad knowledge until a student explicitly approves them.
          </p>

          {proposals.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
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
                    className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-[#6D4AFF]">
                        {prop.action_type.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          prop.approval_status === "approved"
                            ? "bg-[#76E7BE]/35 text-[#102A42]"
                            : prop.approval_status === "rejected"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {prop.approval_status}
                      </span>
                    </div>

                    <p className="mt-1.5 font-semibold text-[#102A42]">
                      {prop.summary}
                    </p>
                    {contentPreview && (
                      <p className="mt-1 line-clamp-4 text-[#163B57]">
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
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#299A78] px-2.5 py-1.5 font-semibold text-white hover:bg-[#238365]"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveProposal(prop.id, "rejected")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-50"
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
