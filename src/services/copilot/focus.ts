import type { CopilotInput } from "@/ai/schemas/copilot";
import { getAdminDb } from "@/lib/firebase/admin";
import { isStageRevealed } from "@/services/faultline/state-machine";
import type { TopicStatus } from "@/types/domain";

export interface StudyTopic {
  id: string;
  title: string;
  description: string;
  order: number;
  status: TopicStatus;
  attempts: number;
  missed: number;
  unsure: number;
}

export async function squadTopics(squadId: string, input: CopilotInput) {
  const snapshot = await getAdminDb().collection("topics").where("squad_id", "==", squadId).get();
  return snapshot.docs
    .filter(doc => !input.topicIds?.length || input.topicIds.includes(doc.id))
    .map(doc => {
      const data = doc.data();
      return {
        id: doc.id, title: data.title as string, description: (data.description ?? "") as string,
        order: (data.sort_order ?? 0) as number,
      };
    });
}

export async function personalTopics(squadId: string, userId: string, syllabus: ReturnType<typeof squadTopics>) {
  const db = getAdminDb();
  const own = (collection: string) => db.collection(collection)
    .where("squad_id", "==", squadId).where("user_id", "==", userId).get();
  const [rows, claims, submissions] = await Promise.all([
    syllabus,
    own("topic_claims"), own("submissions"),
  ]);
  const prepared = new Map(claims.docs.map(d => [d.data().topic_id, d.data().status]));
  const topics = new Map<string, StudyTopic>();
  for (const doc of rows) {
    // topics.status describes the group. Personal status starts with the student's own claim.
    topics.set(doc.id, {
      ...doc,
      status: prepared.get(doc.id) === "unprepared" ? "weak"
        : prepared.has(doc.id) ? "insufficient_evidence" : "unassessed",
      attempts: 0, missed: 0, unsure: 0,
    });
  }

  // Read only rounds the student attempted. Never look up keys for an unrevealed stage.
  const recent = submissions.docs.map(d => d.data())
    .filter(s => s.user_id === userId && s.squad_id === squadId)
    .sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at))).slice(0, 60);
  await Promise.all(recent.map(async s => {
    const stage = s.question_stage;
    if (stage !== "original" && stage !== "twin") return;
    const round = (await db.collection("quiz_rounds").doc(s.round_id).get()).data();
    if (!round || round.squad_id !== squadId || !isStageRevealed(round.state, stage)) return;
    const topic = topics.get(round.topic_id);
    const id = stage === "original" ? round.original_question_id : round.twin_question_id;
    if (!topic || !id) return;
    const key = (await db.collection("question_keys").doc(id).get()).data();
    if (!key?.correct_option_id) return;
    topic.attempts++;
    if (s.selected_option_id !== key.correct_option_id) topic.missed++;
    else if (s.confidence === "low") topic.unsure++;
  }));
  for (const topic of topics.values()) {
    if (topic.attempts) {
      topic.status = topic.missed ? "weak" : topic.unsure ? "fragile" : "solid";
    }
  }
  return [...topics.values()];
}

const DAY = 86_400_000;
export function studyWindow(input: CopilotInput, squadExam?: string | null, now = Date.now()) {
  const hours = Number(input.prompt.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i)?.[1]);
  const minutes = Math.floor(60 * (input.hoursAvailable ?? (hours >= 0.1 && hours <= 24 ? hours : 1)));
  const relative = /\btomorrow\b/i.test(input.prompt) ? 1 : /\bexam today\b/i.test(input.prompt) ? 0 : null;
  const date = input.examDate ?? (relative === null ? squadExam : null);
  // Date-only inputs refer to calendar days in India, independent of the server's time zone.
  const today = Math.floor((now + 330 * 60_000) / DAY);
  const days = date ? Math.floor(Date.parse(date) / DAY) - today : relative;
  const upcoming = days !== null && days >= 0 ? days : null;
  return { minutes, days: upcoming, urgent: upcoming !== null && upcoming <= 2 };
}

export function rankTopics(topics: StudyTopic[], prompt: string, urgent: boolean) {
  const priority = { weak: 4, fragile: 3, unassessed: 2, insufficient_evidence: 1, solid: 0 };
  const mentioned = (t: StudyTopic) => Number(prompt.toLowerCase().includes(t.title.toLowerCase()));
  // Without exam weightings, repeated misses and frequently attempted topics proxy for yield.
  const yieldScore = (t: StudyTopic) => 3 * t.missed + t.unsure + t.attempts;
  return [...topics].sort((a, b) =>
    (!urgent && mentioned(b) - mentioned(a)) ||
    priority[b.status] - priority[a.status] ||
    (urgent && yieldScore(b) - yieldScore(a)) ||
    mentioned(b) - mentioned(a) ||
    b.missed - a.missed || a.order - b.order || a.id.localeCompare(b.id)
  );
}

export function makeFocus(ranked: StudyTopic[], window: ReturnType<typeof studyWindow>, subject: string) {
  const { minutes, urgent, days } = window;
  const chosen = ranked.slice(0, Math.min(3, Math.max(1, Math.floor(minutes / 20))));
  const summary = days === null ? minutes + " minutes for this session."
    : (days === 0 ? "Exam today" : days === 1 ? "Exam tomorrow" : "Exam in " + days + " days")
      + " · " + minutes + " minutes for " + (urgent ? "targeted revision." : "study.");
  if (!chosen.length) {
    const setup = Math.min(10, minutes);
    return { summary, focus: [
      {
        title: subject || "Start your syllabus",
        reason: "No matching syllabus topics yet.",
        action: `${setup} min · Add the topics you want to revise in the Topics tab.`,
      },
      ...(minutes > setup ? [{
        title: urgent ? "Timed practice" : "Recall check",
        reason: "You need a starting point to identify gaps.",
        action: `${minutes - setup} min · ${urgent ? "Try past questions under a timer." : "Write what you remember without notes."}`,
      }] : []),
    ] };
  }
  // Split the budget into equal blocks, giving the first weak topic an extra block near the exam.
  const bonus = urgent && chosen[0]?.status === "weak" ? 1 : 0;
  const block = Math.floor(minutes / (chosen.length + bonus));
  const focus = chosen.map((t, i) => {
    const duration = i === 0 ? minutes - (chosen.length - 1) * block : block;
    const reason = t.missed ? `You missed ${t.missed} of ${t.attempts} revealed questions.`
      : t.unsure ? "You answered correctly with low confidence."
      : t.status === "weak" ? "You marked this topic unprepared."
      : t.status === "solid" ? "Your revealed answers were correct and confident."
      : t.status === "insufficient_evidence" ? "You marked this prepared but haven’t tested it yet."
      : "You haven’t tested this topic yet.";
    const action = urgent ? "Try timed questions on this topic."
      : t.status === "weak" ? "Rework one example without notes."
      : "Explain the main idea from memory.";
    return { title: t.title.replace(/\s+/g, " ").trim(), reason, action: `${duration} min · ${action}` };
  });
  return { summary, focus };
}
