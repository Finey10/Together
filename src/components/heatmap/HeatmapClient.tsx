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
import type { TopicStatus, TopicStatusSummary } from "@/types/domain";

interface HeatmapTopic extends TopicStatusSummary {
  id: string;
  title: string;
  description: string;
}

const TILE_COLORS: Record<TopicStatus, string> = {
  unassessed: "border-slate-200 bg-slate-50",
  insufficient_evidence: "border-sky-200 bg-sky-50/70",
  weak: "border-rose-300 bg-rose-50",
  fragile: "border-amber-300 bg-amber-50",
  solid: "border-[#299A78]/40 bg-[#76E7BE]/20",
};

const BAR_COLORS: Record<TopicStatus, string> = {
  unassessed: "#94A3B8",
  insufficient_evidence: "#0EA5E9",
  weak: "#E11D48",
  fragile: "#F59E0B",
  solid: "#299A78",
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
            <div className="flex items-center gap-2">
              <Grid3X3 className="h-5 w-5 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#102A42]">
                Collective Knowledge Heatmap
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#163B57]">
              Unassessed topics are clearly separated from Weak topics. Twin question gains appear as a separate post-discussion indicator.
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
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                  filter === statusKey
                    ? "border-[#6D4AFF] bg-[#6D4AFF] text-white"
                    : "border-[#E8EEF2] bg-[#F7F7FC] text-[#163B57] hover:bg-white"
                }`}
              >
                {statusKey === "all"
                  ? `All (${topics.length})`
                  : `${statusKey.replaceAll("_", " ")} (${counts[statusKey]})`}
              </button>
            ))}
          </div>
        </div>

        {/* Clear Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs">
          <span className="font-bold text-[#102A42]">Legend:</span>
          <TopicStatusBadge status="solid" />
          <TopicStatusBadge status="fragile" />
          <TopicStatusBadge status="weak" />
          <TopicStatusBadge status="insufficient_evidence" />
          <TopicStatusBadge status="unassessed" />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#76E7BE]/35 px-2.5 py-0.5 text-xs font-semibold text-[#102A42]">
            <TrendingUp className="h-3 w-3 text-[#299A78]" /> Post-Discussion
            Twin Improvement
          </span>
        </div>

        {topics.length > 0 && (
          <div className="mt-5 h-44 w-full rounded-xl border border-[#E8EEF2] bg-white p-3">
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
        <div className="card-surface p-8 text-center text-sm text-[#163B57]">
          No topics match this filter yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTopics.map((topic) => (
            <div
              key={topic.id}
              className={`rounded-2xl border p-5 transition-all ${TILE_COLORS[topic.status]}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-[#102A42]">
                  {topic.title}
                </h3>
                <TopicStatusBadge status={topic.status} />
              </div>

              <p className="mt-2 text-xs font-semibold text-[#102A42]">
                {topic.evidenceStrength === "none" && "No evidence yet"}
                {topic.evidenceStrength === "limited" &&
                  "Limited evidence. Treat this result as provisional until two distinct questions have at least three submissions each."}
                {topic.evidenceStrength === "moderate" && "Moderate evidence"}
                {topic.evidenceStrength === "strong" && "Strong evidence"}
              </p>

              {topic.postDiscussionImproved && (
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#299A78] border border-[#299A78]/30">
                  <TrendingUp className="h-3 w-3" /> Improved on Twin Check
                </div>
              )}

              <p className="mt-2.5 text-xs leading-relaxed text-[#163B57]">
                {topic.reason}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-black/5 pt-3 text-xs">
                <span className="font-semibold text-[#102A42]">
                  {topic.assessedRoundCount > 0
                    ? `${Math.round(topic.averageAccuracy * 100)}% avg (${topic.assessedRoundCount} rounds)`
                    : "Not yet tested"}
                </span>
                <Link
                  href={`/squads/${squadId}/assessments`}
                  className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF] hover:underline"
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
