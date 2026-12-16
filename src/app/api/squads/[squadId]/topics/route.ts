import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { CreateTopicSchema } from "@/lib/validation/schemas";
import { handleApiError } from "@/lib/api/http";
import { recordStudyActivity } from "@/services/squads/squad-service";

const BatchTopicsSchema = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(120),
        description: z.string().trim().max(500).optional().default(""),
        subtopics: z
          .array(
            z.object({
              title: z.string().trim().min(2).max(120),
              description: z.string().trim().max(500).optional().default(""),
            })
          )
          .optional()
          .default([]),
      })
    )
    .min(1),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const [topicsSnap, claimsSnap] = await Promise.all([
      db.collection("topics").where("squad_id", "==", squadId).get(),
      db.collection("topic_claims").where("squad_id", "==", squadId).get(),
    ]);

    const topics = topicsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort(
        (a, b) =>
          ((a as { sort_order?: number }).sort_order ?? 0) -
          ((b as { sort_order?: number }).sort_order ?? 0)
      );

    const claims = claimsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    return NextResponse.json({
      topics,
      claims,
      currentUserId: user.id,
    });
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
    const db = getAdminDb();
    const now = new Date().toISOString();

    if (Array.isArray(body?.topics)) {
      const parsed = BatchTopicsSchema.parse(body);
      const created: Array<Record<string, unknown>> = [];
      const batch = db.batch();
      let order = 0;

      for (const item of parsed.topics) {
        const parentRef = db.collection("topics").doc();
        const parentData = {
          id: parentRef.id,
          squad_id: squadId,
          title: item.title,
          description: item.description ?? "",
          parent_topic_id: null,
          status: "unassessed",
          is_prepared: false,
          post_discussion_improved: false,
          sort_order: order++,
          created_at: now,
        };
        batch.set(parentRef, parentData);
        created.push(parentData);

        for (const sub of item.subtopics) {
          const childRef = db.collection("topics").doc();
          const childData = {
            id: childRef.id,
            squad_id: squadId,
            title: sub.title,
            description: sub.description ?? "",
            parent_topic_id: parentRef.id,
            status: "unassessed",
            is_prepared: false,
            post_discussion_improved: false,
            sort_order: order++,
            created_at: now,
          };
          batch.set(childRef, childData);
          created.push(childData);
        }
      }

      await batch.commit();

      await recordStudyActivity({
        squadId,
        userId: user.id,
        activityType: "topics_added",
        summary: `Saved ${created.length} syllabus topics`,
      });

      return NextResponse.json({ topics: created }, { status: 201 });
    }

    const parsed = CreateTopicSchema.parse(body);
    const topicRef = db.collection("topics").doc();
    const topic = {
      id: topicRef.id,
      squad_id: squadId,
      title: parsed.title,
      description: parsed.description ?? "",
      parent_topic_id: parsed.parentTopicId ?? null,
      status: "unassessed",
      is_prepared: false,
      post_discussion_improved: false,
      sort_order: Date.now(),
      created_at: now,
    };
    await topicRef.set(topic);

    return NextResponse.json({ topic }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
