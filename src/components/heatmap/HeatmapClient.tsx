"use client";

import Link from "next/link";
import { useState } from "react";
import { Grid3X3, TrendingUp, ArrowRight } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { TopicStatusBadge } from "@/components/ui/StatusBadges";
import { ProgressRing } from "@/components/ui/ProgressRing";
import type { TopicStatus, TopicStatusSummary } from "@/types/domain";

interface HeatmapTopic extends TopicStatusSummary {
  id: string;
  title: string;
  description: string;
}

const TILE_COLORS: Record<TopicStatus, string> = {
  unassessed:
    "border-[#CBD5E1] bg-white dark:border-white/15 dark:bg-[#0D131E]",
  insufficient_evidence:
    "border-[#8DA8C4] bg-[#DCE7F3]/50 dark:border-[#99C2EC]/35 dark:bg-[#131E30]",
  weak: "border-[#EAB8B8] bg-[#FBEAEA] dark:border-[#F87171]/35 dark:bg-[#241216]",
  fragile:
    "border-[#E6CE93] bg-[#FBF3DF] dark:border-[#FBBF24]/35 dark:bg-[#211A0E]",
  solid:
    "border-[#9FD0BF] bg-[#E3F1EC] dark:border-[#76E7BE]/35 dark:bg-[#0D211B]",
};

const BAR_COLORS: Record<TopicStatus, string> = {
  unassessed: "#8B98AA",
  insufficient_evidence: "#5D7EA0",
  weak: "#C53030",
  fragile: "#C07F1B",
  solid: "#2C7A62",
};

export function HeatmapClient({
  squadId,
  topics,
}: {
  squadId: string;
  topics: HeatmapTopic[];
}) {
  const [filter, setFilter] = useState<TopicStatus | "all">("all");

  const counts: Record<TopicStatus, number> = {
    solid: topics.filter((t) => t.status === "solid").length,
    fragile: topics.filter((t) => t.status === "fragile").length,
    weak: topics.filter((t) => t.status === "weak").length,
    insufficient_evidence: topics.filter(
      (t) => t.status === "insufficient_evidence"
    ).length,
    unassessed: topics.filter((t) => t.status === "unassessed").length,
  };

  const chartData = [
    { key: "solid" as const, label: "Solid", count: counts.solid },
    { key: "fragile" as const, label: "Fragile", count: counts.fragile },
    { key: "weak" as const, label: "Weak", count: counts.weak },
    {
      key: "insufficient_evidence" as const,
      label: "Insufficient",
      count: counts.insufficient_evidence,
    },
    {
      key: "unassessed" as const,
      label: "Unassessed",
      count: counts.unassessed,
    },
  ];

  const visibleTopics =
    filter === "all" ? topics : topics.filter((t) => t.status === filter);

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Grid3X3 className="h-3.5 w-3.5" />
              COLLECTIVE KNOWLEDGE HEATMAP
            </span>
            <p className="mt-2 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
              Unassessed topics are clearly separated from Weak topics. Twin
              question gains appear as a separate post-discussion indicator.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                "all",
                "weak",
                "fragile",
                "solid",
                "insufficient_evidence",
                "unassessed",
              ] as const
            ).map((statusKey) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setFilter(statusKey)}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide transition ${
                  filter === statusKey
                    ? "border-[#263042] bg-[#263042] text-white dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10]"
                    : "border-[#CBD5E1] bg-[#F8FAFC] text-[#5F6D80] hover:bg-white hover:text-[#263042] dark:border-white/15 dark:bg-[#0D131E] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                }`}
              >
                {statusKey === "all"
                  ? `All (${topics.length})`
                  : `${statusKey.replaceAll("_", " ")} (${counts[statusKey]})`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs dark:border-white/15 dark:bg-[#0D131E]">
          <span className="font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
            Legend:
          </span>
          <TopicStatusBadge status="solid" />
          <TopicStatusBadge status="fragile" />
          <TopicStatusBadge status="weak" />
          <TopicStatusBadge status="insufficient_evidence" />
          <TopicStatusBadge status="unassessed" />
          <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#0F2721] dark:text-[#76E7BE]">
            <TrendingUp className="h-3 w-3" /> Post-Discussion Twin Improvement
          </span>
        </div>

        {topics.length > 0 && (
          <div className="mt-5 h-44 w-full rounded-xl border border-[#CBD5E1] bg-white p-3 dark:border-white/15 dark:bg-[#080B10]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.key} fill={BAR_COLORS[entry.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {visibleTopics.length === 0 ? (
        <div className="card-surface p-8 text-center text-xs text-[#5F6D80] dark:text-[#98A4B7]">
          No topics match this filter yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTopics.map((topic) => (
            <div
              key={topic.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${TILE_COLORS[topic.status]}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                      {topic.title}
                    </h3>
                    <div className="mt-1.5">
                      <TopicStatusBadge status={topic.status} />
                    </div>
                  </div>
                  <ProgressRing
                    percent={
                      topic.assessedRoundCount > 0
                        ? topic.averageAccuracy * 100
                        : 0
                    }
                    size={42}
                    strokeWidth={4}
                  />
                </div>

                {topic.postDiscussionImproved && (
                  <div className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#0F2721] dark:text-[#76E7BE]">
                    <TrendingUp className="h-3 w-3" /> Improved on Twin Check
                  </div>
                )}

                <p className="mt-2.5 text-xs font-semibold text-[#263042] dark:text-[#ECE9E2]">
                  {topic.evidenceStrength === "none" && "No evidence yet"}
                  {topic.evidenceStrength === "limited" &&
                    "Limited evidence. Treat this result as provisional until two distinct questions have at least three submissions each."}
                  {topic.evidenceStrength === "moderate" && "Moderate evidence"}
                  {topic.evidenceStrength === "strong" && "Strong evidence"}
                </p>

                <p className="mt-1.5 text-xs leading-relaxed text-[#5F6D80] dark:text-[#98A4B7]">
                  {topic.reason}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-xs dark:border-white/10">
                <span className="font-bold text-[#263042] dark:text-[#ECE9E2]">
                  {topic.assessedRoundCount > 0
                    ? `${Math.round(topic.averageAccuracy * 100)}% avg (${topic.assessedRoundCount} rounds)`
                    : "Not yet tested"}
                </span>
                <Link
                  href={`/squads/${squadId}/assessments`}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold uppercase text-[#263042] shadow-2xs hover:bg-[#263042] hover:text-white dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
                >
                  Assess <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
