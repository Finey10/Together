export type OptionId = "A" | "B" | "C" | "D";

export type ConfidenceLevel = "low" | "medium" | "high";

export type QuestionStage = "original" | "twin";

export type RoundState =
  | "open"
  | "locked"
  | "revealed"
  | "twin_open"
  | "twin_locked"
  | "twin_revealed"
  | "closed";

export type FaultLineClassification =
  | "insufficient_evidence"
  | "shared_blind_spot"
  | "solid"
  | "fragile"
  | "split_understanding"
  | "knowledge_gap";

export type TopicStatus =
  | "unassessed"
  | "insufficient_evidence"
  | "weak"
  | "fragile"
  | "solid";

export type VerificationStatus = "manual" | "pending" | "verified" | "needs_review" | "rejected";

export type DocumentProcessingStatus =
  | "pending"
  | "processing"
  | "processed"
  | "failed";

export type ProposalActionType =
  | "propose_resolution_note"
  | "propose_revision_task"
  | "propose_topics"
  | "recommend_next_topic";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface QuestionOption {
  id: OptionId;
  text: string;
}

export interface ClientQuestion {
  id: string;
  squad_id: string;
  topic_id: string;
  question_text: string;
  options: QuestionOption[];
  source_document_id: string | null;
  source_page: number | null;
  source_chunk_id: string | null;
  source_quote: string | null;
  twin_question_id: string | null;
  is_twin: boolean;
  difficulty: "easy" | "medium" | "hard";
  verification_status: VerificationStatus;
  created_at: string;
}

export interface SubmissionRecord {
  userId: string;
  selectedOptionId: OptionId;
  confidence: ConfidenceLevel;
}

export interface OptionCounts {
  A: number;
  B: number;
  C: number;
  D: number;
}

export interface ConfidenceCounts {
  low: number;
  medium: number;
  high: number;
}

export interface ClassificationResult {
  classification: FaultLineClassification;
  validSubmissionCount: number;
  correctCount: number;
  accuracy: number;
  optionCounts: OptionCounts;
  confidenceCounts: ConfidenceCounts;
  distinctOptionCount: number;
  dominantMisconceptionOption: OptionId | null;
  individualFragileCount: number;
  fragileSubmissionUserIds: string[];
  recommendedActivity: string;
}

export type EvidenceStrength = "none" | "limited" | "moderate" | "strong";

export interface TopicAssessmentEvidence {
  questionId?: string;
  validSubmissionCount?: number;
  roundId: string;
  questionStage: QuestionStage;
  classification: FaultLineClassification;
  accuracy: number;
  createdAt: string;
}

export interface TopicStatusSummary {
  evidenceStrength: EvidenceStrength;
  status: TopicStatus;
  assessedRoundCount: number;
  averageAccuracy: number;
  postDiscussionImproved: boolean;
  reason: string;
}

export interface PeerEvidenceRecord {
  userId: string;
  displayName: string;
  optIn: boolean;
  questionId: string;
  isCorrect: boolean;
  confidence: ConfidenceLevel;
}

export interface PeerExplainerSuggestion {
  userId: string;
  displayName: string;
  correctCount: number;
  totalAssessed: number;
  summary: string;
}

export interface SourceReference {
  documentId: string;
  fileName: string;
  pageNumber: number;
  chunkId: string;
  excerpt: string;
}
