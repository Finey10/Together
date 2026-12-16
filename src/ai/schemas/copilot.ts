import { z } from "zod";
import { QuestionOptionSchema } from "@/lib/validation/schemas";

const text = z.string().trim().min(1);
export const CopilotRequestSchema = z.object({
  prompt: text.max(2000),
  topicIds: z.array(text.max(128).regex(/^[\w-]+$/)).max(20).optional(),
  examDate: z.string().date().optional(),
  examContext: text.max(100).optional(),
  hoursAvailable: z.number().min(0.1).max(24).optional(),
  language: text.max(40).regex(/^[\p{L}\p{M} -]+$/u).optional(),
}).strict();

export const CopilotAgentSchema = z.enum(["coach", "paper", "explainer", "resource"]);
export const ClassificationSchema = z.object({ agents: z.array(CopilotAgentSchema).max(4) });
export const ExplanationSchema = z.object({
  sentences: z.array(text.max(240)).length(3),
  keyPoints: z.array(text.max(240)).length(3),
  example: text.max(500),
  memoryTrick: text.max(240),
});
export const ExplanationResultSchema = z.object({
  sufficientSources: z.boolean(),
  sourceIndexes: z.array(z.number().int().min(1)).max(6),
  explanation: ExplanationSchema,
});

const SourceSchema = z.object({
  documentId: text,
  pageNumber: z.number().int().positive(),
  fileName: text,
});
export const PracticeQuestionSchema = z.object({
  id: text,
  question: text.max(1200),
  options: z.array(QuestionOptionSchema).length(4),
  source: SourceSchema,
  status: z.enum(["verified", "needs_review"]),
});
export const FocusSchema = z.array(z.object({
  title: text.max(120),
  reason: text.max(180),
  action: text.max(180),
})).max(3);
export const VideoIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{11}$/);
export const YouTubeVideoSchema = z.object({
  videoId: VideoIdSchema,
  title: text,
  channel: text,
  duration: text,
  thumbnail: z.string().url(),
  url: z.string().url(),
  whyItHelps: text.max(140),
}).refine(v => v.url === "https://www.youtube.com/watch?v=" + v.videoId &&
  v.thumbnail.startsWith("https://i.ytimg.com/vi/" + v.videoId + "/"));

export const TopicResourcesSchema = z.object({
  topic: text,
  videos: z.array(YouTubeVideoSchema).max(3),
  searchLink: z.object({
    title: z.literal("Search on YouTube"),
    url: z.string().url().startsWith("https://www.youtube.com/results?search_query="),
  }).optional(),
});

export type YouTubeVideo = z.infer<typeof YouTubeVideoSchema>;
export type TopicResources = z.infer<typeof TopicResourcesSchema>;

const CardBase = z.object({
  title: text.max(100),
  summary: text.max(280),
  sources: z.array(SourceSchema),
  status: z.enum(["loading", "ready", "empty", "needs_review", "error"]),
});
export const CopilotCardSchema = z.discriminatedUnion("agent", [
  CardBase.extend({ agent: z.literal("coach"), details: text.nullable() }),
  CardBase.extend({ agent: z.literal("paper"), details: z.array(PracticeQuestionSchema).nullable() }),
  CardBase.extend({ agent: z.literal("explainer"), details: ExplanationSchema.nullable() }),
  CardBase.extend({ agent: z.literal("resource"), details: z.array(TopicResourcesSchema).nullable() }),
]);
export const CopilotResponseSchema = z.object({
  focus: FocusSchema,
  cards: z.array(CopilotCardSchema).min(1).max(4),
});

export type CopilotInput = z.infer<typeof CopilotRequestSchema>;
export type Agent = z.infer<typeof CopilotAgentSchema>;
export type Card = z.infer<typeof CopilotCardSchema>;
export type CopilotResponse = z.infer<typeof CopilotResponseSchema>;
