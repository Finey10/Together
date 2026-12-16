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
import { ProgressRing } from "@/components/ui/ProgressRing";
import type { TopicStatus } from "@/types/domain";

const STATUS_PERCENT: Record<TopicStatus, number> = {
  solid: 95,
  fragile: 65,
  insufficient_evidence: 40,
  weak: 25,
  unassessed: 0,
};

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

  const workflowCards = [
    {
      href: `/squads/${squadId}/topics`,
      title: "1. ORGANIZE TOPICS",
      desc: "extract syllabus & subtopics",
      count: topics.length,
      isDark: false,
      progress: topics.length > 0 ? 100 : 15,
    },
    {
      href: `/squads/${squadId}/materials`,
      title: "2. UPLOAD PDF NOTES",
      desc: "page-indexed for bloom citations",
      count: processedDocs,
      isDark: true,
      progress: processedDocs > 0 ? 100 : 20,
    },
    {
      href: `/squads/${squadId}/assessments`,
      title: "3. FAULTLINE QUIZ",
      desc: "private answer + confidence check",
      count: rounds.length,
      isDark: false,
      progress: rounds.length > 0 ? 80 : 10,
    },
    {
      href: `/squads/${squadId}/bloom`,
      title: "4. RESOLVE WITH BLOOM",
      desc: "source-backed resolution notes",
      count: pendingProposalsCount,
      isDark: true,
      progress: pendingProposalsCount > 0 ? 60 : 90,
    },
  ];

  return (
    <SquadShell squad={squad} user={user}>
      <div className="space-y-6">
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
              <span>Squad Members</span>
              <Users className="h-4 w-4 text-[#263042] dark:text-[#99C2EC]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#263042] dark:text-[#ECE9E2]">
              {members.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
              Invite: <span className="font-mono">{squad.invite_code}</span>
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
              <span>Syllabus Topics</span>
              <BookOpen className="h-4 w-4 text-[#263042] dark:text-[#99C2EC]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#263042] dark:text-[#ECE9E2]">
              {topics.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
              {solidCount} solid • {weakCount} weak
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
              <span>Indexed PDFs</span>
              <FileText className="h-4 w-4 text-[#263042] dark:text-[#99C2EC]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#263042] dark:text-[#ECE9E2]">
              {processedDocs}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
              Ready for Bloom RAG retrieval
            </p>
          </div>

          <div className="card-surface p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
              <span>Pending Proposals</span>
              <Sparkles className="h-4 w-4 text-[#263042] dark:text-[#99C2EC]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#263042] dark:text-[#ECE9E2]">
              {pendingProposalsCount}
            </p>
            <Link
              href={`/squads/${squadId}/bloom`}
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#263042] underline decoration-[#A5BDD6] decoration-2 dark:text-[#99C2EC] dark:decoration-[#99C2EC]/50"
            >
              Review with Bloom <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#263042] dark:text-lg dark:text-[#ECE9E2]">
                    COURSE ACTIVITY & WORKFLOW
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                    {squad.description ||
                      "follow the diagnostic loop for exam mastery"}
                  </p>
                </div>
                <Link
                  href={`/squads/${squadId}/heatmap`}
                  className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase"
                >
                  <Grid3X3 className="h-3.5 w-3.5" /> Heatmap
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {workflowCards.map((step) => (
                  <Link
                    key={step.title}
                    href={step.href}
                    className={`group block p-4 transition hover:-translate-y-0.5 hover:shadow-md ${
                      step.isDark ? "card-charcoal" : "card-steel"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-extrabold uppercase tracking-tight dark:font-editorial dark:text-lg">
                          {step.title}
                        </p>
                        <p
                          className={`mt-0.5 text-xs ${
                            step.isDark
                              ? "text-slate-300"
                              : "text-[#263042]/80 dark:text-[#98A4B7]"
                          }`}
                        >
                          {step.desc}
                        </p>
                      </div>
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tabular-nums ${
                          step.isDark
                            ? "bg-white text-[#263042] dark:border dark:border-white/20 dark:bg-transparent dark:text-[#ECE9E2]"
                            : "bg-white text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]"
                        }`}
                      >
                        {String(step.count).padStart(2, "0")}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div
                        className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                          step.isDark
                            ? "bg-white/20"
                            : "bg-white/55 dark:bg-white/15"
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${
                            step.isDark
                              ? "bg-[#A5BDD6] dark:bg-[#99C2EC]"
                              : "bg-[#263042] dark:bg-[#99C2EC]"
                          }`}
                          style={{ width: `${step.progress}%` }}
                        />
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                        go to next{" "}
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="card-surface p-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-[#ECE9E2]">
                RECENT ASSESSMENT ROUNDS
              </h3>
              {rounds.length === 0 ? (
                <p className="mt-2.5 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                  No assessment rounds started yet.{" "}
                  <Link
                    href={`/squads/${squadId}/assessments`}
                    className="font-bold text-[#263042] underline dark:text-[#99C2EC]"
                  >
                    Start your first round
                  </Link>
                  .
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {rounds.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/squads/${squadId}/rounds/${r.id}`}
                        className="flex items-center justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-xs transition hover:border-[#263042] dark:border-white/15 dark:bg-[#0D131E] dark:hover:border-[#99C2EC]"
                      >
                        <span className="flex items-center gap-2 font-bold text-[#263042] dark:text-[#ECE9E2]">
                          <CheckSquare className="h-3.5 w-3.5 text-[#5F6D80] dark:text-[#99C2EC]" />
                          {r.topicTitle}
                        </span>
                        <span className="rounded-full bg-[#A5BDD6]/55 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#263042] dark:bg-[#99C2EC]/20 dark:text-[#99C2EC]">
                          {r.state.replaceAll("_", " ")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-[#ECE9E2]">
                  classmates ({members.length})
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A5BDD6] text-xs font-extrabold text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]">
                  {members.length}
                </span>
              </div>

              <div className="mt-3.5 flex items-center -space-x-2">
                {members.slice(0, 6).map((m) => {
                  const ini = m.displayName
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();
                  return (
                    <span
                      key={m.id}
                      title={`${m.displayName} (${m.role})`}
                      className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#A5BDD6] text-[11px] font-extrabold text-[#263042] dark:border-[#0C1018] dark:bg-[#172336] dark:text-[#99C2EC]"
                    >
                      {ini || "ST"}
                    </span>
                  );
                })}
              </div>

              <ul className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                {members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-[#263042] dark:text-[#ECE9E2]">
                      {m.displayName}
                    </span>
                    <span className="rounded-full bg-[#F1F4F8] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5F6D80] dark:bg-white/10 dark:text-[#98A4B7]">
                      {m.role}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
                  MY LEARNING (TOPICS)
                </h2>
                <ShieldAlert className="h-4 w-4 text-[#5F6D80] dark:text-[#99C2EC]" />
              </div>

              {topics.length === 0 ? (
                <p className="mt-3 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                  No topics added yet.
                </p>
              ) : (
                <ul className="mt-3.5 space-y-3">
                  {topics.slice(0, 5).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                          {t.title}
                        </p>
                        <div className="mt-1">
                          <TopicStatusBadge status={t.status} />
                        </div>
                      </div>
                      <ProgressRing
                        percent={STATUS_PERCENT[t.status]}
                        size={42}
                        strokeWidth={4}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card-charcoal p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#A5BDD6] dark:text-[#99C2EC]">
                ACTIVITY ON THE PLATFORM
              </p>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-2xl font-extrabold tabular-nums">
                    {solidCount} / {topics.length || 0} SOLID
                  </p>
                  <p className="mt-1 text-[11px] text-slate-300 dark:text-[#98A4B7]">
                    your progress is proof of your dedication
                  </p>
                </div>
                <div className="flex items-end gap-1.5">
                  <span className="h-5 w-2 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                  <span className="h-10 w-2 rounded-full bg-white" />
                  <span className="h-7 w-2 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
            RECENT SQUAD ACTIVITY
          </h2>
          {activities.length === 0 ? (
            <p className="mt-2 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
              Activity updates will appear as teammates upload notes and run
              assessments.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {activities.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs dark:border-white/15 dark:bg-[#0D131E] sm:flex-row sm:items-center"
                >
                  <span className="font-semibold text-[#263042] dark:text-[#ECE9E2]">
                    {a.summary}
                  </span>
                  <span className="text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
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
