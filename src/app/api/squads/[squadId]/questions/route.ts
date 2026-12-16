import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { CreateManualQuestionSchema } from "@/lib/validation/schemas";
import { handleApiError } from "@/lib/api/http";
import { recordStudyActivity } from "@/services/squads/squad-service";

export async function GET(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const url = new URL(request.url);
    const topicId = url.searchParams.get("topicId");

    const snap = await db
      .collection("questions")
      .where("squad_id", "==", squadId)
      .get();

    const questions = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((q) => {
        const rec = q as Record<string, unknown>;
        if (rec.is_twin === true) return false;
        if (rec.verification_status === "rejected") return false;
        if (topicId && rec.topic_id !== topicId) return false;
        return true;
      })
      .sort((a, b) =>
        String((b as { created_at?: string }).created_at ?? "").localeCompare(
          String((a as { created_at?: string }).created_at ?? "")
        )
      );

    // question_keys is NEVER queried here
    return NextResponse.json({ questions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const body = await request.json();
    const parsed = CreateManualQuestionSchema.parse(body);
    const db = getAdminDb();

    const topicSnap = await db.collection("topics").doc(parsed.topicId).get();
    const topic = topicSnap.data();

    if (!topicSnap.exists || !topic || topic.squad_id !== squadId) {
      return NextResponse.json(
        { error: "Topic does not belong to this squad." },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    let twinId: string | null = null;

    if (parsed.twinQuestion) {
      const twinRef = db.collection("questions").doc();
      twinId = twinRef.id;

      await twinRef.set({
        id: twinId,
        squad_id: squadId,
        topic_id: parsed.topicId,
        question_text: parsed.twinQuestion.questionText,
        options: parsed.twinQuestion.options,
        source_document_id: parsed.sourceDocumentId ?? null,
        source_page: parsed.sourcePage ?? null,
        source_chunk_id: null,
        source_quote: parsed.sourceQuote ?? null,
        twin_question_id: null,
        is_twin: true,
        difficulty: parsed.difficulty,
        verification_status: "manual",
        created_by: user.id,
        created_at: now,
      });

      await db.collection("question_keys").doc(twinId).set({
        question_id: twinId,
        correct_option_id: parsed.twinQuestion.correctOptionId,
        explanation: parsed.twinQuestion.explanation,
        misconception_metadata: {},
        created_at: now,
      });
    }

    const qRef = db.collection("questions").doc();
    const question = {
      id: qRef.id,
      squad_id: squadId,
      topic_id: parsed.topicId,
      question_text: parsed.questionText,
      options: parsed.options,
      source_document_id: parsed.sourceDocumentId ?? null,
      source_page: parsed.sourcePage ?? null,
      source_chunk_id: null,
      source_quote: parsed.sourceQuote ?? null,
      twin_question_id: twinId,
      is_twin: false,
      difficulty: parsed.difficulty,
      verification_status: "manual",
      created_by: user.id,
      created_at: now,
    };
    await qRef.set(question);

    await db.collection("question_keys").doc(qRef.id).set({
      question_id: qRef.id,
      correct_option_id: parsed.correctOptionId,
      explanation: parsed.explanation,
      misconception_metadata: {},
      created_at: now,
    });

    await recordStudyActivity({
      squadId,
      userId: user.id,
      activityType: "question_created",
      summary: `Added manual assessment question for "${String(topic.title)}"`,
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
