"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Users,
  TrendingUp,
  ArrowRight,
  Loader2,
} from "lucide-react";
import {
  ClassificationBadge,
  TopicStatusBadge,
} from "@/components/ui/StatusBadges";
import { ProgressRing } from "@/components/ui/ProgressRing";
import type {
  FaultLineClassification,
  PeerExplainerSuggestion,
  TopicStatus,
} from "@/types/domain";

interface TopicSummaryRow {
  id: string;
  title: string;
  description: string;
  summary: {
    status: TopicStatus;
    assessedRoundCount: number;
    averageAccuracy: number;
    postDiscussionImproved: boolean;
    reason: string;
  };
  peerExplainers: PeerExplainerSuggestion[];
}

interface AggregateRow {
  id: string;
  round_id: string;
  question_stage: "original" | "twin";
  option_counts: Record<string, number>;
  valid_submission_count: number;
  classification: FaultLineClassification;
  correct_option_id: string;
  dominant_misconception_option: string | null;
  recommended_activity: string;
  created_at: string;
}

export function FaultLineClient({ squadId }: { squadId: string }) {
  const [loading, setLoading] = useState(true);
  const [topicSummaries, setTopicSummaries] = useState<TopicSummaryRow[]>([]);
  const [aggregates, setAggregates] = useState<AggregateRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/squads/${squadId}/faultline`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          if (active) setError(data.error ?? "Failed to load FaultLine data");
          return;
        }
        if (active) {
          setTopicSummaries(data.topicSummaries ?? []);
          setAggregates(data.aggregates ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [squadId]);

  if (loading) {
    return (
      <div className="card-surface flex items-center justify-center gap-2 p-12 text-xs font-bold uppercase text-[#786252] dark:text-[#C2AE9D]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2C1E15] dark:text-[#F4B37D]" />
        Loading FaultLine group diagnostics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#EAB8B8] bg-[#FBEAEA] p-6 text-sm font-semibold text-[#9B2C2C] dark:border-[#F87171]/35 dark:bg-[#361A18] dark:text-[#FCA5A5]">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
          <ShieldAlert className="h-3.5 w-3.5" />
          FAULTLINE TOPIC DIAGNOSTICS & PEER MATCHING
        </span>
        <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
          All classifications are computed deterministically. Individual answers
          are never exposed—only anonymous group patterns and opt-in peer
          explainers.
        </p>

        {topicSummaries.length === 0 ? (
          <p className="mt-4 text-xs text-[#786252] dark:text-[#C2AE9D]">
            Add syllabus topics and complete at least one assessment round to
            view FaultLine insights.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {topicSummaries.map((topic) => (
              <div
                key={topic.id}
                className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase text-[#2C1E15] dark:text-[#F7EDE2]">
                      {topic.title}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <TopicStatusBadge status={topic.summary.status} />
                      {topic.summary.postDiscussionImproved && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[10px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/35 dark:bg-[#172C24] dark:text-[#76E7BE]">
                          <TrendingUp className="h-3 w-3" />
                          Twin Improved
                        </span>
                      )}
                    </div>
                  </div>
                  <ProgressRing
                    percent={
                      topic.summary.assessedRoundCount > 0
                        ? topic.summary.averageAccuracy * 100
                        : 0
                    }
                    size={44}
                    strokeWidth={4}
                  />
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
                  {topic.summary.reason}
                </p>

                {topic.peerExplainers.length > 0 && (
                  <div className="mt-3 rounded-xl border border-[#D49664] bg-[#F4B37D]/20 p-3 dark:border-[#F4B37D]/35 dark:bg-[#2E2016]">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-[#2C1E15] dark:text-[#F4B37D]">
                      <Users className="h-3.5 w-3.5" /> Opt-In Peer Explainer
                    </p>
                    {topic.peerExplainers.map((pe) => (
                      <p
                        key={pe.userId}
                        className="mt-1 text-xs font-semibold text-[#2C1E15] dark:text-[#F7EDE2]"
                      >
                        {pe.summary}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card-surface p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
          REVEALED ROUND BREAKDOWN ({aggregates.length})
        </h2>

        {aggregates.length === 0 ? (
          <p className="mt-3 text-xs text-[#786252] dark:text-[#C2AE9D]">
            No rounds revealed yet.{" "}
            <Link
              href={`/squads/${squadId}/assessments`}
              className="font-bold text-[#2C1E15] underline dark:text-[#F4B37D]"
            >
              Launch an assessment
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {aggregates.map((agg) => (
              <div
                key={agg.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D] sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClassificationBadge classification={agg.classification} />
                    <span className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#786252] dark:border-[#F4B37D]/20 dark:bg-[#241912] dark:text-[#C2AE9D]">
                      {agg.question_stage} stage
                    </span>
                    <span className="text-xs text-[#786252] dark:text-[#C2AE9D]">
                      {agg.valid_submission_count} submissions • Correct: Option{" "}
                      <strong className="text-[#2C1E15] dark:text-[#F7EDE2]">
                        {agg.correct_option_id}
                      </strong>
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#2C1E15] dark:text-[#F7EDE2]">
                    {agg.recommended_activity}
                  </p>
                </div>

                <Link
                  href={`/squads/${squadId}/rounds/${agg.round_id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2C1E15] px-4 py-2 text-xs font-bold uppercase text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                >
                  View Round <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
