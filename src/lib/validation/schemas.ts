import { z } from "zod";

// Firestore creates 20-character IDs. Older records use UUIDs.
const RecordId = z.union([z.string().uuid(), z.string().regex(/^[A-Za-z0-9]{20}$/)]);

export const OptionIdSchema = z.enum(["A", "B", "C", "D"]);
export const ConfidenceSchema = z.enum(["low", "medium", "high"]);
export const QuestionStageSchema = z.enum(["original", "twin"]);
export const RoundStateSchema = z.enum([
  "open",
  "locked",
  "revealed",
  "twin_open",
  "twin_locked",
  "twin_revealed",
  "closed",
]);

export const QuestionOptionSchema = z.object({
  id: OptionIdSchema,
  text: z.string().trim().min(1).max(500),
});

export const CreateSquadSchema = z.object({
  name: z.string().trim().min(2, "Squad name must be at least 2 characters").max(80),
  subject: z.string().trim().min(2, "Subject must be at least 2 characters").max(80),
  description: z.string().trim().max(500).optional().default(""),
  examDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .optional()
    .nullable(),
});

export const JoinSquadSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(4, "Invite code is required")
    .max(24)
    .transform((v) => v.toUpperCase()),
});

export const CreateTopicSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().default(""),
  parentTopicId: RecordId.optional().nullable(),
});

export const UpdateTopicSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  isPrepared: z.boolean().optional(),
  parentTopicId: RecordId.nullable().optional(),
});

export const CreateManualQuestionSchema = z.object({
  topicId: RecordId,
  questionText: z.string().trim().min(10).max(1000),
  options: z.array(QuestionOptionSchema).length(4),
  correctOptionId: OptionIdSchema,
  explanation: z.string().trim().min(5).max(1500),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
  sourceDocumentId: z.string().uuid().optional().nullable(),
  sourcePage: z.number().int().min(1).optional().nullable(),
  sourceQuote: z.string().trim().max(500).optional().nullable(),
  twinQuestion: z
    .object({
      questionText: z.string().trim().min(10).max(1000),
      options: z.array(QuestionOptionSchema).length(4),
      correctOptionId: OptionIdSchema,
      explanation: z.string().trim().min(5).max(1500),
    })
    .optional(),
});

export const StartRoundSchema = z.object({
  topicId: RecordId,
  questionId: RecordId,
});

export const SubmitAnswerSchema = z.object({
  questionStage: QuestionStageSchema,
  selectedOptionId: OptionIdSchema,
  confidence: ConfidenceSchema,
});

export const TransitionRoundSchema = z.object({
  targetState: RoundStateSchema,
});

export const ResolutionNoteCreateSchema = z.object({
  topicId: RecordId,
  roundId: RecordId.optional().nullable(),
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(10).max(10000),
  sourceReferences: z
    .array(
      z.object({
        documentId: z.string().uuid(),
        fileName: z.string(),
        pageNumber: z.number().int().min(1),
        chunkId: RecordId.optional(),
        excerpt: z.string(),
      })
    )
    .optional()
    .default([]),
});

export const ResolutionNoteUpdateSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  content: z.string().trim().min(10).max(10000).optional(),
  approvalStatus: z.enum(["pending", "approved", "rejected"]).optional(),
});

export const BloomRequestSchema = z.object({
  prompt: z.string().trim().min(2).max(2000),
  topicId: RecordId.optional().nullable(),
  roundId: RecordId.optional().nullable(),
  operation: z
    .enum([
      "auto",
      "research",
      "explain_misconception",
      "propose_resolution",
      "recommend_topic",
    ])
    .optional()
    .default("auto"),
});

export const PrepareQuestionsSchema = z.object({
  topicId: RecordId,
  count: z.number().int().min(1).max(3).optional().default(1),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
});
