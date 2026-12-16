import type { FaultLineClassification, TopicStatus } from "@/types/domain";

const CLASSIFICATION_STYLES: Record<
  FaultLineClassification,
  { label: string; classes: string }
> = {
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes:
      "bg-[#E8E7F5] text-[#3C437A] border-[#B4B7DE] dark:bg-[#222544] dark:text-[#B4B8E8] dark:border-[#7A7FB8]/45",
  },
  shared_blind_spot: {
    label: "Shared Blind Spot",
    classes:
      "bg-[#FBEAEA] text-[#9B2C2C] border-[#EAB8B8] dark:bg-[#361A18] dark:text-[#FCA5A5] dark:border-[#F87171]/35",
  },
  solid: {
    label: "Solid Understanding",
    classes:
      "bg-[#E3F1EC] text-[#1F5E4B] border-[#9FD0BF] dark:bg-[#172C24] dark:text-[#76E7BE] dark:border-[#76E7BE]/35",
  },
  fragile: {
    label: "Fragile Understanding",
    classes:
      "bg-[#FDF0DF] text-[#9A581B] border-[#E8BF90] dark:bg-[#382616] dark:text-[#F4B37D] dark:border-[#F4B37D]/45",
  },
  split_understanding: {
    label: "Split Understanding",
    classes:
      "bg-[#F9E8DC] text-[#9A4A1C] border-[#E5B89A] dark:bg-[#352116] dark:text-[#FDBA74] dark:border-[#FB923C]/35",
  },
  knowledge_gap: {
    label: "Knowledge Gap",
    classes:
      "bg-[#EEE9F7] text-[#3C437A] border-[#C6BCE4] dark:bg-[#252440] dark:text-[#C5C9F4] dark:border-[#7A7FB8]/40",
  },
};

const TOPIC_STATUS_STYLES: Record<
  TopicStatus,
  { label: string; classes: string; dot: string }
> = {
  unassessed: {
    label: "Unassessed",
    classes:
      "bg-[#F4ECE3] text-[#786252] border-[#DFD0C0] dark:bg-[#291E16] dark:text-[#C2AE9D] dark:border-[#F4B37D]/20",
    dot: "bg-[#A18A77]",
  },
  insufficient_evidence: {
    label: "Insufficient Evidence",
    classes:
      "bg-[#E8E7F5] text-[#3C437A] border-[#B4B7DE] dark:bg-[#222544] dark:text-[#B4B8E8] dark:border-[#7A7FB8]/40",
    dot: "bg-[#5B609A] dark:bg-[#7A7FB8]",
  },
  weak: {
    label: "Weak",
    classes:
      "bg-[#FBEAEA] text-[#9B2C2C] border-[#EAB8B8] dark:bg-[#361A18] dark:text-[#FCA5A5] dark:border-[#F87171]/35",
    dot: "bg-[#C53030] dark:bg-[#F87171]",
  },
  fragile: {
    label: "Fragile",
    classes:
      "bg-[#FDF0DF] text-[#9A581B] border-[#E8BF90] dark:bg-[#382616] dark:text-[#F4B37D] dark:border-[#F4B37D]/45",
    dot: "bg-[#C97F49] dark:bg-[#F4B37D]",
  },
  solid: {
    label: "Solid",
    classes:
      "bg-[#E3F1EC] text-[#1F5E4B] border-[#9FD0BF] dark:bg-[#172C24] dark:text-[#76E7BE] dark:border-[#76E7BE]/35",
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
