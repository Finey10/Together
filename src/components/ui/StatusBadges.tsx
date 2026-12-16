import type { FaultLineClassification, TopicStatus } from "@/types/domain";

const CLASSIFICATION_STYLES: Record<
  FaultLineClassification,
  { label: string; classes: string }
> = {
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
  },
  shared_blind_spot: {
    label: "Shared Blind Spot",
    classes: "bg-rose-50 text-rose-800 border-rose-200",
  },
  solid: {
    label: "Solid Understanding",
    classes: "bg-[#76E7BE]/30 text-[#102A42] border-[#299A78]/30",
  },
  fragile: {
    label: "Fragile Understanding",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
  },
  split_understanding: {
    label: "Split Understanding",
    classes: "bg-orange-50 text-orange-800 border-orange-200",
  },
  knowledge_gap: {
    label: "Knowledge Gap",
    classes: "bg-violet-50 text-[#6D4AFF] border-[#6D4AFF]/30",
  },
};

const TOPIC_STATUS_STYLES: Record<
  TopicStatus,
  { label: string; classes: string; dot: string }
> = {
  unassessed: {
    label: "Unassessed",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-500",
  },
  weak: {
    label: "Weak",
    classes: "bg-rose-50 text-rose-800 border-rose-200",
    dot: "bg-rose-500",
  },
  fragile: {
    label: "Fragile",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  solid: {
    label: "Solid",
    classes: "bg-[#76E7BE]/35 text-[#102A42] border-[#299A78]/40",
    dot: "bg-[#299A78]",
  },
};

export function ClassificationBadge({
  classification,
}: {
  classification: FaultLineClassification;
}) {
  const style = CLASSIFICATION_STYLES[classification];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.classes}`}
    >
      {style.label}
    </span>
  );
}

export function TopicStatusBadge({ status }: { status: TopicStatus }) {
  const style = TOPIC_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
