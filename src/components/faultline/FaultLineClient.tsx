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
      <div className="card-surface flex items-center justify-center gap-2 p-12 text-sm text-[#163B57]">
        <Loader2 className="h-4 w-4 animate-spin text-[#6D4AFF]" />
        Loading FaultLine group diagnostics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="card-surface border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#6D4AFF]" />
          <h2 className="text-base font-bold text-[#102A42]">
            FaultLine Topic Diagnostics & Peer Gap-Matching
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#163B57]">
          All classifications are computed deterministically. Individual answers are never exposed—only anonymous group patterns and opt-in peer explainers.
        </p>

        {topicSummaries.length === 0 ? (
          <p className="mt-4 text-sm text-[#163B57]">
            Add syllabus topics and complete at least one assessment round to view FaultLine insights.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {topicSummaries.map((topic) => (
              <div
                key={topic.id}
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#102A42]">
                    {topic.title}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {topic.summary.postDiscussionImproved && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#76E7BE]/35 px-2 py-0.5 text-[10px] font-bold text-[#102A42]">
                        <TrendingUp className="h-3 w-3 text-[#299A78]" />
                        Twin Improved
                      </span>
                    )}
                    <TopicStatusBadge status={topic.summary.status} />
                  </div>
                </div>

                <p className="mt-2 text-xs text-[#163B57]">
                  {topic.summary.reason}
                </p>

                {topic.peerExplainers.length > 0 && (
                  <div className="mt-3 rounded-lg border border-[#6D4AFF]/25 bg-white p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#6D4AFF]">
                      <Users className="h-3.5 w-3.5" /> Opt-In Peer Explainer
                    </p>
                    {topic.peerExplainers.map((pe) => (
                      <p
                        key={pe.userId}
                        className="mt-1 text-xs font-medium text-[#102A42]"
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
        <h2 className="text-base font-bold text-[#102A42]">
          Revealed Round Breakdown ({aggregates.length})
        </h2>

        {aggregates.length === 0 ? (
          <p className="mt-3 text-sm text-[#163B57]">
            No rounds revealed yet.{" "}
            <Link
              href={`/squads/${squadId}/assessments`}
              className="font-semibold text-[#6D4AFF] hover:underline"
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
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClassificationBadge classification={agg.classification} />
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-[#163B57] border border-[#E8EEF2]">
                      {agg.question_stage} stage
                    </span>
                    <span className="text-xs text-[#163B57]">
                      {agg.valid_submission_count} submissions • Correct: Option{" "}
                      <strong>{agg.correct_option_id}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-[#102A42]">
                    {agg.recommended_activity}
                  </p>
                </div>

                <Link
                  href={`/squads/${squadId}/rounds/${agg.round_id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E8EEF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#6D4AFF] hover:bg-slate-50"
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
