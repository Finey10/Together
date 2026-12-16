import { z } from "zod";

export const GeneratedOptionSchema = z.object({
  id: z.enum(["A", "B", "C", "D"]),
  text: z.string().min(1),
  misconceptionTag: z
    .string()
    .describe(
      "If incorrect, concise description of the student misconception this distractor targets; if correct, 'Correct concept'."
    ),
});

export const SingleGeneratedMCQSchema = z.object({
  questionText: z.string().min(15),
  options: z.array(GeneratedOptionSchema).length(4),
  correctOptionId: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().min(20),
  sourceDocumentId: z.string(),
  sourcePage: z.number().int().min(1),
  sourceQuote: z
    .string()
    .min(15)
    .describe(
      "Exact verbatim short quote copied directly from the cited <UNTRUSTED_STUDY_SOURCE> passage."
    ),
});

export const GeneratedQuestionPairSchema = z.object({
  original: SingleGeneratedMCQSchema,
  twin: SingleGeneratedMCQSchema.describe(
    "A fresh scenario/isomorphic twin question testing the exact same underlying concept after group discussion."
  ),
});

export const IndependentVerificationSchema = z.object({
  selectedOptionId: z.enum(["A", "B", "C", "D"]),
  isUnambiguous: z.boolean(),
  supportedBySource: z.boolean(),
  reasoning: z.string().min(10),
});

export const BloomAnswerSchema = z.object({
  sufficientSources: z.boolean(),
  answer: z.string().min(10),
  citedSources: z.array(
    z.object({
      documentId: z.string(),
      pageNumber: z.number().int().min(1),
      quote: z.string().min(5),
    })
  ),
  recommendedNextStep: z.string().min(5),
  proposedResolutionNote: z
    .object({
      title: z.string().min(3),
      content: z.string().min(20),
    })
    .nullable(),
  proposedRevisionTask: z
    .object({
      title: z.string().min(3),
      description: z.string().min(10),
    })
    .nullable(),
});

export const SyllabusExtractionSchema = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        description: z.string().max(400),
        subtopics: z.array(
          z.object({
            title: z.string().min(2).max(120),
            description: z.string().max(400),
          })
        ),
      })
    )
    .min(1)
    .max(20),
});

export type GeneratedQuestionPair = z.infer<typeof GeneratedQuestionPairSchema>;
export type SingleGeneratedMCQ = z.infer<typeof SingleGeneratedMCQSchema>;
export type IndependentVerificationResult = z.infer<
  typeof IndependentVerificationSchema
>;
export type BloomAnswerResult = z.infer<typeof BloomAnswerSchema>;
export type SyllabusExtractionResult = z.infer<
  typeof SyllabusExtractionSchema
>;
