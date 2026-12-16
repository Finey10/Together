import type { FaultLineClassification, TopicStatus } from "@/types/domain";

const CLASSIFICATION_STYLES: Record<
  FaultLineClassification,
  { label: string; classes: string }
> = {
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes:
      "bg-[#DCE7F3] text-[#263042] border-[#A5BDD6] dark:bg-[#172336] dark:text-[#99C2EC] dark:border-[#99C2EC]/35",
  },
  shared_blind_spot: {
    label: "Shared Blind Spot",
    classes:
      "bg-[#FBEAEA] text-[#9B2C2C] border-[#EAB8B8] dark:bg-[#2A1419] dark:text-[#FCA5A5] dark:border-[#F87171]/35",
  },
  solid: {
    label: "Solid Understanding",
    classes:
      "bg-[#E3F1EC] text-[#1F5E4B] border-[#9FD0BF] dark:bg-[#0F2721] dark:text-[#76E7BE] dark:border-[#76E7BE]/35",
  },
  fragile: {
    label: "Fragile Understanding",
    classes:
      "bg-[#FBF3DF] text-[#8A5A14] border-[#E6CE93] dark:bg-[#271F10] dark:text-[#FCD34D] dark:border-[#FBBF24]/35",
  },
  split_understanding: {
    label: "Split Understanding",
    classes:
      "bg-[#F9EDE4] text-[#9A4A1C] border-[#E5C1A7] dark:bg-[#281A12] dark:text-[#FDBA74] dark:border-[#FB923C]/35",
  },
  knowledge_gap: {
    label: "Knowledge Gap",
    classes:
      "bg-[#E6ECF5] text-[#263042] border-[#A5BDD6] dark:bg-[#182235] dark:text-[#99C2EC] dark:border-[#99C2EC]/35",
  },
};

const TOPIC_STATUS_STYLES: Record<
  TopicStatus,
  { label: string; classes: string; dot: string }
> = {
  unassessed: {
    label: "Unassessed",
    classes:
      "bg-[#F1F4F8] text-[#5F6D80] border-[#CBD5E1] dark:bg-[#161D2B] dark:text-[#98A4B7] dark:border-white/15",
    dot: "bg-[#8B98AA]",
  },
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes:
      "bg-[#DCE7F3] text-[#263042] border-[#A5BDD6] dark:bg-[#172336] dark:text-[#99C2EC] dark:border-[#99C2EC]/35",
    dot: "bg-[#5D7EA0] dark:bg-[#99C2EC]",
  },
  weak: {
    label: "Weak",
    classes:
      "bg-[#FBEAEA] text-[#9B2C2C] border-[#EAB8B8] dark:bg-[#2A1419] dark:text-[#FCA5A5] dark:border-[#F87171]/35",
    dot: "bg-[#C53030] dark:bg-[#F87171]",
  },
  fragile: {
    label: "Fragile",
    classes:
      "bg-[#FBF3DF] text-[#8A5A14] border-[#E6CE93] dark:bg-[#271F10] dark:text-[#FCD34D] dark:border-[#FBBF24]/35",
    dot: "bg-[#C07F1B] dark:bg-[#FBBF24]",
  },
  solid: {
    label: "Solid",
    classes:
      "bg-[#E3F1EC] text-[#1F5E4B] border-[#9FD0BF] dark:bg-[#0F2721] dark:text-[#76E7BE] dark:border-[#76E7BE]/35",
    dot: "bg-[#2C7A62] dark:bg-[#76E7BE]",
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
      className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide ${style.classes}`}
    >
      {style.label}
    </span>
  );
}

export function TopicStatusBadge({ status }: { status: TopicStatus }) {
  const style = TOPIC_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
