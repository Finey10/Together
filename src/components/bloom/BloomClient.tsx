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
            <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#0F2721] dark:text-[#76E7BE]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Propose-Only & Source-Grounded
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#5F6D80] dark:text-[#98A4B7]">
            Bloom routes your request through Knowledge Research, Learning
            Coach, and Citation Validation—and never publishes shared notes
            without your approval or reads open assessment keys.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#263042] dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2]"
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
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#263042] dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2]"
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
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#263042] dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2]"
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
                className="rounded-full border border-[#8DA8C4] bg-[#DCE7F3]/50 px-3 py-1 text-[11px] font-bold text-[#263042] hover:bg-[#A5BDD6] dark:border-[#99C2EC]/30 dark:bg-[#152033] dark:text-[#99C2EC] dark:hover:bg-[#1C2C46]"
              >
                Explain FaultLine misconception & draft note
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrompt("What topic should our squad study next?")
                }
                className="rounded-full border border-[#8DA8C4] bg-[#DCE7F3]/50 px-3 py-1 text-[11px] font-bold text-[#263042] hover:bg-[#A5BDD6] dark:border-[#99C2EC]/30 dark:bg-[#152033] dark:text-[#99C2EC] dark:hover:bg-[#1C2C46]"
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
                className="flex-1 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
              <button
                type="submit"
                disabled={running || !prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Running...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 text-[#A5BDD6] dark:text-[#080B10]" />{" "}
                    Ask Bloom
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          {interactions.length === 0 ? (
            <div className="card-surface p-8 text-center text-xs text-[#5F6D80] dark:text-[#98A4B7]">
              No Bloom orchestrations run yet. Ask a question above to retrieve
              grounded passages from your squad’s PDFs.
            </div>
          ) : (
            interactions.map((item) => (
              <div key={item.id} className="card-surface space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#263042] dark:text-[#ECE9E2]">
                    {item.prompt}
                  </p>
                  <span className="pill-steel shrink-0 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                    {item.intent.replaceAll("_", " ")}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#5F6D80] dark:text-[#A4B0C2]">
                  {item.response_text}
                </p>

                {Array.isArray(item.sources) && item.sources.length > 0 && (
                  <div className="rounded-xl border border-[#8DA8C4] bg-[#DCE7F3]/45 p-3 dark:border-[#99C2EC]/30 dark:bg-[#152033]">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-[#263042] dark:text-[#99C2EC]">
                      <BookOpen className="h-3.5 w-3.5" /> Retrieved & Validated
                      PDF Sources
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {item.sources.map((src, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-[#5F6D80] dark:text-[#A4B0C2]"
                        >
                          <strong className="text-[#263042] dark:text-[#ECE9E2]">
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
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
            PENDING APPROVALS ({pendingProposals.length})
          </h2>
          <p className="mt-1.5 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
            Bloom proposals never modify shared squad knowledge until a student
            explicitly approves them.
          </p>

          {proposals.length === 0 ? (
            <p className="mt-4 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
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
                    className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs dark:border-white/15 dark:bg-[#0D131E]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold uppercase text-[#263042] dark:text-[#99C2EC]">
                        {prop.action_type.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          prop.approval_status === "approved"
                            ? "border-[#9FD0BF] bg-[#E3F1EC] text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#0F2721] dark:text-[#76E7BE]"
                            : prop.approval_status === "rejected"
                            ? "border-[#EAB8B8] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/30 dark:bg-[#2A1419] dark:text-[#FCA5A5]"
                            : "border-[#E6CE93] bg-[#FBF3DF] text-[#8A5A14] dark:border-[#FBBF24]/30 dark:bg-[#271F10] dark:text-[#FCD34D]"
                        }`}
                      >
                        {prop.approval_status}
                      </span>
                    </div>

                    <p className="mt-1.5 font-bold text-[#263042] dark:text-[#ECE9E2]">
                      {prop.summary}
                    </p>
                    {contentPreview && (
                      <p className="mt-1 line-clamp-4 text-[#5F6D80] dark:text-[#98A4B7]">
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
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#263042] px-2.5 py-1.5 font-bold text-white hover:bg-[#1E2736] dark:bg-[#99C2EC] dark:text-[#080B10]"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveProposal(prop.id, "rejected")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#EAB8B8] bg-[#FBEAEA] px-2.5 py-1.5 font-bold text-[#9B2C2C] hover:bg-[#F5D6D6] dark:border-[#F87171]/35 dark:bg-[#2A1419] dark:text-[#FCA5A5]"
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
