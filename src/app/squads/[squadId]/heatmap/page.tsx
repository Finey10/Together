import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { HeatmapClient } from "@/components/heatmap/HeatmapClient";
import { aggregateTopicStatus } from "@/services/faultline/topic-status";
import type {
  FaultLineClassification,
  QuestionStage,
  TopicStatus,
} from "@/types/domain";

export default async function HeatmapPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [topicsSnap, assessmentsSnap] = await Promise.all([
    db.collection("topics").where("squad_id", "==", squadId).get(),
    db.collection("topic_assessments").where("squad_id", "==", squadId).get(),
  ]);

  const assessments = assessmentsSnap.docs.map((d) => d.data());

  const enrichedTopics = topicsSnap.docs
    .map((d) => {
      const t = d.data();
      const topicAssessments = assessments
        .filter((a) => a.topic_id === d.id)
        .map((a) => ({
          roundId: a.round_id as string,
          questionStage: a.question_stage as QuestionStage,
          classification: a.classification as FaultLineClassification,
          accuracy: Number(a.accuracy),
          createdAt: a.created_at as string,
        }));

      const summary = aggregateTopicStatus(topicAssessments);
      return {
        id: d.id,
        title: t.title as string,
        description: (t.description as string) ?? "",
        status: (summary.status ?? t.status) as TopicStatus,
        assessedRoundCount: summary.assessedRoundCount,
        averageAccuracy: summary.averageAccuracy,
        postDiscussionImproved: summary.postDiscussionImproved,
        reason: summary.reason,
        sort_order: (t.sort_order as number) ?? 0,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <SquadShell squad={squad} user={user}>
      <HeatmapClient squadId={squadId} topics={enrichedTopics} />
    </SquadShell>
  );
}
