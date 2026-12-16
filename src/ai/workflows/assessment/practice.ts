import { generateQuestionPairFromSources } from "./generator";
import { deterministicCitationCheck, verifyGeneratedQuestion } from "@/ai/workflows/verification/verifier";
import { runKnowledgeResearch } from "@/ai/workflows/knowledge/research";
import { PracticeQuestionSchema, type CopilotInput } from "@/ai/schemas/copilot";
import type { SingleGeneratedMCQ } from "@/ai/schemas/bloom-schemas";
import type { StudyTopic } from "@/services/copilot/focus";
import { getAdminDb } from "@/lib/firebase/admin";

export function questionKey(id: string, mcq: SingleGeneratedMCQ, reasoning: string | null, now: string) {
  return {
    question_id: id,
    correct_option_id: mcq.correctOptionId,
    explanation: mcq.explanation,
    misconception_metadata: Object.fromEntries(mcq.options.map(o => [o.id, o.misconceptionTag])),
    verifier_reasoning: reasoning,
    created_at: now,
  };
}

export async function practicePaper(
  squadId: string, userId: string, input: CopilotInput, ranked: StudyTopic[], signal: AbortSignal
) {
  // At most two generator calls. A weak topic gets both scenarios before a stronger topic.
  const targets = [...ranked].sort((a, b) => Number(b.status === "weak") - Number(a.status === "weak")).slice(0, 2);
  if (!targets.length && input.topicIds?.length) return [];
  const db = getAdminDb();
  const batch = db.batch();
  const now = new Date().toISOString();
  const requests = targets.length ? targets : [null];
  const results = await Promise.allSettled(requests.map(async (topic, index) => {
    const query = topic ? topic.title + " " + topic.description : input.prompt;
    let research = await runKnowledgeResearch({
      squadId, topicId: topic?.id, query, limit: 5, allowSample: true,
    });
    if (!research.hasEvidence && topic && !input.topicIds?.length) {
      signal.throwIfAborted();
      research = await runKnowledgeResearch({ squadId, query, limit: 5 });
    }
    signal.throwIfAborted();
    if (!research.hasEvidence) return [];
    const pair = await generateQuestionPairFromSources({
      topicTitle: topic?.title ?? "Review the supplied materials", topicDescription: topic?.description ?? "", difficulty: "medium",
      chunks: research.chunks, language: input.language, signal,
    });
    signal.throwIfAborted();
    const candidates = index && targets[0]?.status === "weak" && topic?.status !== "weak"
      ? [pair.original] : [pair.original, pair.twin];
    const checked = await Promise.allSettled(candidates.map(async mcq => {
      const citation = deterministicCitationCheck(mcq, research.chunks);
      const chunk = citation.matchedChunk;
      if (!citation.ok || !chunk) return null;
      const verdict = await verifyGeneratedQuestion(mcq, research.chunks, signal).catch(() => null);
      signal.throwIfAborted();
      // Keep personalized questions out of shared assessment pools and squad activity.
      const ref = db.collection("practice_questions").doc();
      const question = PracticeQuestionSchema.parse({
        id: ref.id, question: mcq.questionText,
        options: mcq.options.map(({ id, text }) => ({ id, text })),
        source: { documentId: chunk.documentId, pageNumber: chunk.pageNumber, fileName: chunk.fileName },
        status: verdict?.passed ? "verified" : "needs_review",
      });
      batch.set(ref, {
        ...question, squad_id: squadId, user_id: userId, topic_id: topic?.id ?? null,
        source_chunk_id: chunk.id, created_at: now,
      });
      batch.set(db.collection("question_keys").doc(ref.id),
        questionKey(ref.id, mcq, verdict?.verifierReasoning ?? null, now));
      return question;
    }));
    return checked.flatMap(r => r.status === "fulfilled" && r.value ? [r.value] : []);
  }));
  signal.throwIfAborted();
  const questions = results.flatMap(r => r.status === "fulfilled" ? r.value : []);
  if (questions.length) await batch.commit();
  else if (results.some(r => r.status === "rejected")) throw new Error("Paper unavailable");
  return questions;
}
