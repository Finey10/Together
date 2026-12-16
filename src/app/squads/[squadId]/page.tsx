import Link from "next/link";
import {
  Users,
  BookOpen,
  FileText,
  CheckSquare,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Grid3X3,
} from "lucide-react";
import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { SquadShell } from "@/components/layout/SquadShell";
import { TopicStatusBadge } from "@/components/ui/StatusBadges";
import type { TopicStatus } from "@/types/domain";

export default async function SquadOverviewPage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  const db = getAdminDb();

  const [
    membersSnap,
    topicsSnap,
    docsSnap,
    roundsSnap,
    activitiesSnap,
    proposalsSnap,
  ] = await Promise.all([
    db.collection("squad_members").where("squad_id", "==", squadId).get(),
    db.collection("topics").where("squad_id", "==", squadId).get(),
    db.collection("documents").where("squad_id", "==", squadId).get(),
    db.collection("quiz_rounds").where("squad_id", "==", squadId).get(),
    db.collection("study_activities").where("squad_id", "==", squadId).get(),
    db.collection("action_proposals").where("squad_id", "==", squadId).get(),
  ]);

  const members = membersSnap.docs.map((d) => ({
    id: d.id,
    displayName: (d.data().display_name as string) ?? "Student",
    role: (d.data().role as string) ?? "member",
  }));

  const topics = topicsSnap.docs
    .map((d) => ({
      id: d.id,
      title: d.data().title as string,
      status: (d.data().status as TopicStatus) ?? "unassessed",
      sort_order: (d.data().sort_order as number) ?? 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const rounds = roundsSnap.docs
    .map((d) => ({
      id: d.id,
      state: d.data().state as string,
      topicTitle: topicMap.get(d.data().topic_id as string) ?? "Topic",
      created_at: (d.data().created_at as string) ?? "",
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  const activities = activitiesSnap.docs
    .map((d) => ({
      id: d.id,
      summary: d.data().summary as string,
      created_at: (d.data().created_at as string) ?? "",
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);

  const weakCount = topics.filter((t) => t.status === "weak").length;
  const solidCount = topics.filter((t) => t.status === "solid").length;
  const processedDocs = docsSnap.docs.filter(
    (d) => d.data().processing_status === "processed"
  ).length;
  const pendingProposalsCount = proposalsSnap.docs.filter(
    (d) => d.data().approval_status === "pending"
  ).length;

  return (
    <SquadShell squad={squad} user={user}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#163B57]">
              <span>Squad Members</span>
              <Users className="h-4 w-4 text-[#6D4AFF]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#102A42]">
              {members.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Invite: <span className="font-mono">{squad.invite_code}</span>
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#163B57]">
              <span>Syllabus Topics</span>
              <BookOpen className="h-4 w-4 text-[#299A78]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#102A42]">
              {topics.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {solidCount} solid • {weakCount} weak
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#163B57]">
              <span>Indexed PDFs</span>
              <FileText className="h-4 w-4 text-[#6D4AFF]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#102A42]">
              {processedDocs}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Ready for Bloom RAG retrieval
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#163B57]">
              <span>Pending Proposals</span>
              <Sparkles className="h-4 w-4 text-[#299A78]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#102A42]">
              {pendingProposalsCount}
            </p>
            <Link
              href={`/squads/${squadId}/bloom`}
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[#6D4AFF] hover:underline"
            >
              Review with Bloom <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102A42]">
                Quick Workspace Workflow
              </h2>
              <Link
                href={`/squads/${squadId}/heatmap`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D4AFF] hover:underline"
              >
                <Grid3X3 className="h-3.5 w-3.5" /> View Heatmap
              </Link>
            </div>
            <p className="mt-1 text-xs text-[#163B57]">
              {squad.description || "Follow the TOGETHER diagnostic loop for exam mastery."}
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <Link
                href={`/squads/${squadId}/topics`}
                className="flex items-center justify-between rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs font-semibold text-[#102A42] hover:border-[#6D4AFF]/40"
              >
                <span>1. Organize Topics</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#6D4AFF]" />
              </Link>
              <Link
                href={`/squads/${squadId}/materials`}
                className="flex items-center justify-between rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs font-semibold text-[#102A42] hover:border-[#6D4AFF]/40"
              >
                <span>2. Upload PDF Notes</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#6D4AFF]" />
              </Link>
              <Link
                href={`/squads/${squadId}/assessments`}
                className="flex items-center justify-between rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs font-semibold text-[#102A42] hover:border-[#6D4AFF]/40"
              >
                <span>3. Run FaultLine Quiz</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#299A78]" />
              </Link>
              <Link
                href={`/squads/${squadId}/bloom`}
                className="flex items-center justify-between rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs font-semibold text-[#102A42] hover:border-[#6D4AFF]/40"
              >
                <span>4. Resolve with Bloom</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#299A78]" />
              </Link>
            </div>

            <h3 className="mt-6 text-sm font-bold text-[#102A42]">
              Recent Assessment Rounds
            </h3>
            {rounds.length === 0 ? (
              <p className="mt-2 text-xs text-[#163B57]">
                No assessment rounds started yet.{" "}
                <Link
                  href={`/squads/${squadId}/assessments`}
                  className="font-semibold text-[#6D4AFF] hover:underline"
                >
                  Start your first round
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {rounds.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/squads/${squadId}/rounds/${r.id}`}
                      className="flex items-center justify-between rounded-xl border border-[#E8EEF2] px-3.5 py-2.5 text-xs hover:bg-[#F7F7FC]"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#102A42]">
                        <CheckSquare className="h-3.5 w-3.5 text-[#6D4AFF]" />
                        {r.topicTitle}
                      </span>
                      <span className="rounded-full bg-[#F7F7FC] px-2.5 py-0.5 font-semibold uppercase text-[#163B57] border border-[#E8EEF2]">
                        {r.state.replaceAll("_", " ")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-6">
            <div className="card-surface p-5">
              <h2 className="text-base font-bold text-[#102A42]">
                Squad Roster ({members.length})
              </h2>
              <ul className="mt-3 divide-y divide-[#E8EEF2]">
                {members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span className="font-medium text-[#102A42]">
                      {m.displayName}
                    </span>
                    <span className="rounded-md bg-[#F7F7FC] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#163B57]">
                      {m.role}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#102A42]">
                  Topic Status Snapshot
                </h2>
                <ShieldAlert className="h-4 w-4 text-[#6D4AFF]" />
              </div>
              {topics.length === 0 ? (
                <p className="mt-2 text-xs text-[#163B57]">
                  No topics added yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {topics.slice(0, 6).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-[#102A42]">
                        {t.title}
                      </span>
                      <TopicStatusBadge status={t.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-[#102A42]">
            Recent Squad Activity
          </h2>
          {activities.length === 0 ? (
            <p className="mt-2 text-xs text-[#163B57]">
              Activity updates will appear as teammates upload notes and run assessments.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {activities.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2 text-xs sm:flex-row sm:items-center"
                >
                  <span className="font-medium text-[#102A42]">{a.summary}</span>
                  <span className="text-[11px] text-slate-500">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SquadShell>
  );
}
