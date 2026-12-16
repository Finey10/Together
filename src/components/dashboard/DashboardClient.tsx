"use client";

import { StudyCopilot } from "./StudyCopilot";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Plus,
  Users,
  Calendar,
  ArrowRight,
  KeyRound,
  Activity,
  Sparkles,
  LogOut,
  BarChart3,
  Clock,
  BookOpen,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ThemeToggle } from "@/components/ui/ThemeProvider";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface SquadSummary {
  id: string;
  name: string;
  subject: string;
  description: string;
  exam_date: string | null;
  invite_code: string;
  role: "owner" | "member";
}

interface ActivityItem {
  id: string;
  squad_id: string;
  activity_type: string;
  summary: string;
  created_at: string;
}

export function DashboardClient({
  user,
  initialSquads,
  activities,
}: {
  user: { id: string; displayName: string; peerExplainerOptIn: boolean };
  initialSquads: SquadSummary[];
  activities: ActivityItem[];
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [optIn, setOptIn] = useState(user.peerExplainerOptIn);
  const [savingOptIn, setSavingOptIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [activeTab, setActiveTab] = useState<"squads" | "calendar">("squads");

  const squadNameMap = new Map(initialSquads.map((s) => [s.id, s.name]));
  const upcomingExams = initialSquads
    .filter((s) => Boolean(s.exam_date))
    .sort((a, b) => (a.exam_date ?? "").localeCompare(b.exam_date ?? ""));
  const nextExam = upcomingExams[0] ?? null;

  const initials = user.displayName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
      router.push("/auth/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const handleJoinSquad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    try {
      const res = await fetch("/api/squads/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: inviteCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Failed to join squad", "error");
        return;
      }
      pushToast(
        data.alreadyMember
          ? `Already a member of ${data.squad.name}`
          : `Joined ${data.squad.name}!`,
        "success"
      );
      router.push(`/squads/${data.squad.id}`);
      router.refresh();
    } finally {
      setJoining(false);
    }
  };

  const handleToggleOptIn = async () => {
    const nextValue = !optIn;
    setSavingOptIn(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerExplainerOptIn: nextValue }),
      });
      if (!res.ok) {
        pushToast("Could not update preference", "error");
        return;
      }
      setOptIn(nextValue);
      pushToast(
        nextValue
          ? "Opted in to Peer Explainer suggestions"
          : "Opted out of Peer Explainer suggestions",
        "info"
      );
    } finally {
      setSavingOptIn(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="wordly-window overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[215px_1fr]">
          <aside className="rail-sidebar flex flex-col justify-between border-b p-4 lg:min-h-[680px] lg:border-b-0 lg:border-r lg:p-5">
            <div>
              <Link
                href="/"
                className="mb-6 flex items-center gap-2.5 px-2 text-[#263042] dark:text-[#ECE9E2]"
              >
                <BrandLogo size={36} />
                <span className="text-sm font-extrabold uppercase tracking-wider dark:font-editorial dark:text-base">
                  TOGETHER
                </span>
              </Link>

              <nav className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:space-y-1.5 lg:pb-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("squads")}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    activeTab === "squads"
                      ? "bg-white text-[#263042] shadow-xs dark:bg-[#99C2EC] dark:text-[#080B10]"
                      : "text-[#263042]/80 hover:bg-white/40 hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                  }`}
                >
                  <BarChart3 className="h-4 w-4 shrink-0" />
                  <span>efficiency</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("calendar")}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    activeTab === "calendar"
                      ? "bg-white text-[#263042] shadow-xs dark:bg-[#99C2EC] dark:text-[#080B10]"
                      : "text-[#263042]/80 hover:bg-white/40 hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                  }`}
                >
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span>calendar</span>
                </button>

                <Link
                  href="/squads/new"
                  className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#263042]/80 transition hover:bg-white/40 hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>new squad</span>
                </Link>

                <button
                  type="button"
                  onClick={handleToggleOptIn}
                  disabled={savingOptIn}
                  className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-[#263042]/80 transition hover:bg-white/40 hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>peer: {optIn ? "on" : "off"}</span>
                </button>
              </nav>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="mt-4 hidden items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#263042] shadow-2xs transition hover:bg-[#F1F4F8] disabled:opacity-60 dark:border dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2] dark:hover:bg-white/10 lg:flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              {signingOut ? "Signing out" : "LOG OUT"}
            </button>
          </aside>

          <div className="min-w-0 bg-[#F8FAFC] p-5 dark:bg-[#0C1018] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-5 dark:border-white/10">
              <div>
                <h1 className="text-2xl font-extrabold uppercase tracking-tight text-[#263042] dark:font-editorial dark:text-3xl dark:font-semibold dark:text-[#ECE9E2] sm:text-3xl">
                  HELLO,{" "}
                  <span className="dark:italic dark:text-[#99C2EC]">
                    {user.displayName.toUpperCase()}.
                  </span>
                </h1>
                <p className="mt-0.5 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                  every day is a new opportunity to master concepts together
                </p>
              </div>

              <div className="flex items-center gap-3">
                <ThemeToggle />

                <div className="hidden items-center gap-2.5 sm:flex">
                  <div className="text-right leading-tight">
                    <p className="text-xs font-bold text-[#263042] dark:text-[#ECE9E2]">
                      {user.displayName}
                    </p>
                    <p className="text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
                      student
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#263042] bg-[#A5BDD6] text-xs font-extrabold text-[#263042] dark:border-[#99C2EC]/50 dark:bg-[#162235] dark:text-[#99C2EC]">
                    {initials || "ST"}
                  </span>
                </div>

                <Link
                  href="/squads/new"
                  title="Create Study Squad"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#8DA8C4] bg-[#A5BDD6] text-[#263042] transition hover:bg-[#95B0CD] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
                >
                  <Plus className="h-4.5 w-4.5" />
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[11px] font-bold uppercase text-[#263042] dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2] lg:hidden"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <StudyCopilot key={user.id} squads={initialSquads} />

            <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.85fr]">
              <div className="space-y-5">
                <form
                  onSubmit={handleJoinSquad}
                  className="card-surface flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="relative flex-1">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#5F6D80] dark:text-[#98A4B7]" />
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter squad invite code (e.g. TG-A1B2C3)..."
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-xs font-semibold uppercase text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={joining || !inviteCode.trim()}
                    className="rounded-full border border-[#263042] bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-50 dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
                  >
                    {joining ? "Joining..." : "Join Squad"}
                  </button>
                </form>

                {activeTab === "calendar" ? (
                  <div className="card-surface p-5">
                    <div className="flex items-center justify-between">
                      <span className="pill-steel px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                        UPCOMING EXAM SCHEDULE
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("squads")}
                        className="text-xs font-bold text-[#263042] underline dark:text-[#99C2EC]"
                      >
                        Back to Squads
                      </button>
                    </div>
                    {upcomingExams.length === 0 ? (
                      <p className="mt-4 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                        No examination dates scheduled yet. Set an exam date
                        when creating a squad.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-2.5">
                        {upcomingExams.map((s) => (
                          <Link
                            key={s.id}
                            href={`/squads/${s.id}`}
                            className="flex items-center justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 transition hover:border-[#263042] dark:border-white/15 dark:bg-[#0D131E] dark:hover:border-[#99C2EC]"
                          >
                            <div>
                              <p className="text-xs font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                                {s.name}
                              </p>
                              <p className="text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
                                {s.subject}
                              </p>
                            </div>
                            <span className="pill-steel px-3 py-1 text-[11px] font-extrabold tabular-nums">
                              {s.exam_date}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
                        MY STUDY SQUADS ({initialSquads.length})
                      </h2>
                      <Link
                        href="/squads/new"
                        className="text-xs font-bold text-[#263042] underline decoration-[#A5BDD6] decoration-2 underline-offset-4 dark:text-[#99C2EC] dark:decoration-[#99C2EC]/50"
                      >
                        + create squad
                      </Link>
                    </div>

                    {initialSquads.length === 0 ? (
                      <div className="card-surface p-10 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#263042] bg-[#A5BDD6] text-[#263042] dark:border-[#99C2EC]/40 dark:bg-[#172336] dark:text-[#99C2EC]">
                          <Users className="h-6 w-6" />
                        </div>
                        <h3 className="mt-4 text-sm font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                          No study squads yet
                        </h3>
                        <p className="mx-auto mt-1 max-w-sm text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                          Create your first squad for an upcoming exam or join
                          one with an invite code above.
                        </p>
                        <Link
                          href="/squads/new"
                          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white dark:bg-[#99C2EC] dark:text-[#080B10]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Create Squad
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {initialSquads.map((squad, idx) => {
                          const isDark = idx % 2 === 1;
                          return (
                            <Link
                              key={squad.id}
                              href={`/squads/${squad.id}`}
                              className={`group block p-4 transition hover:-translate-y-0.5 hover:shadow-md ${
                                isDark ? "card-charcoal" : "card-steel"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                        isDark
                                          ? "bg-white/15 text-[#A5BDD6] dark:text-[#99C2EC]"
                                          : "bg-white/75 text-[#263042] dark:bg-[#99C2EC]/20 dark:text-[#99C2EC]"
                                      }`}
                                    >
                                      {squad.subject}
                                    </span>
                                    <span
                                      className={`font-mono text-[10px] font-semibold ${
                                        isDark
                                          ? "text-slate-300"
                                          : "text-[#263042]/75 dark:text-[#98A4B7]"
                                      }`}
                                    >
                                      {squad.invite_code}
                                    </span>
                                  </div>
                                  <h3 className="mt-2 text-base font-extrabold uppercase tracking-tight dark:font-editorial dark:text-xl dark:font-semibold">
                                    {squad.name}
                                  </h3>
                                  <p
                                    className={`mt-0.5 line-clamp-1 text-xs ${
                                      isDark
                                        ? "text-slate-300"
                                        : "text-[#263042]/80 dark:text-[#98A4B7]"
                                    }`}
                                  >
                                    {squad.description ||
                                      "collaborative exam preparation workspace"}
                                  </p>
                                </div>

                                <span
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold uppercase shadow-2xs ${
                                    isDark
                                      ? "bg-white text-[#263042] dark:border dark:border-white/20 dark:bg-transparent dark:text-[#ECE9E2]"
                                      : "bg-white text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]"
                                  }`}
                                >
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                              </div>

                              <div className="mt-3.5 flex items-center gap-3">
                                <div
                                  className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                                    isDark
                                      ? "bg-white/20"
                                      : "bg-white/55 dark:bg-white/15"
                                  }`}
                                >
                                  <div
                                    className={`h-full w-2/3 rounded-full ${
                                      isDark
                                        ? "bg-[#A5BDD6] dark:bg-[#99C2EC]"
                                        : "bg-[#263042] dark:bg-[#99C2EC]"
                                    }`}
                                  />
                                </div>
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                                  go to squad{" "}
                                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-5">
                <div className="card-surface p-5">
                  <span className="pill-steel inline-block px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                    EVENTS
                  </span>

                  {nextExam ? (
                    <div className="mt-4 space-y-2.5 text-xs text-[#263042] dark:text-[#ECE9E2]">
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-4 w-4 text-[#5F6D80] dark:text-[#99C2EC]" />
                        <span className="font-semibold">{nextExam.name}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Calendar className="h-4 w-4 text-[#5F6D80] dark:text-[#99C2EC]" />
                        <span className="font-semibold">
                          {nextExam.exam_date}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="h-4 w-4 text-[#5F6D80] dark:text-[#99C2EC]" />
                        <span className="text-[#5F6D80] dark:text-[#98A4B7]">
                          {nextExam.subject}
                        </span>
                      </div>

                      <Link
                        href={`/squads/${nextExam.id}`}
                        className="mt-3 block w-full rounded-full border border-[#8DA8C4] bg-[#A5BDD6] py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-[#263042] transition hover:bg-[#95B0CD] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
                      >
                        DETAILS
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                      <p>
                        No upcoming exam dates set. Add an exam date in a squad
                        to pin it here.
                      </p>
                      <Link
                        href="/squads/new"
                        className="mt-3 block w-full rounded-full border border-[#8DA8C4] bg-[#A5BDD6] py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-[#263042] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10]"
                      >
                        SCHEDULE EXAM
                      </Link>
                    </div>
                  )}
                </div>

                <div className="card-surface p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
                      MY LEARNING
                    </h2>
                    <Activity className="h-4 w-4 text-[#5F6D80] dark:text-[#99C2EC]" />
                  </div>

                  {activities.length === 0 ? (
                    <p className="mt-3 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                      Squad uploads, assessments, and approved resolution notes
                      will appear here.
                    </p>
                  ) : (
                    <ul className="mt-3.5 space-y-3">
                      {activities.slice(0, 4).map((act, index) => (
                        <li
                          key={act.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                              {squadNameMap.get(act.squad_id) ?? "SQUAD"}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
                              {act.summary}
                            </p>
                          </div>
                          <ProgressRing
                            percent={Math.max(25, 90 - index * 18)}
                            size={40}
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
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-2xl font-extrabold tabular-nums">
                        {initialSquads.length}{" "}
                        {initialSquads.length === 1 ? "SQUAD" : "SQUADS"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-300 dark:text-[#98A4B7]">
                        {activities.length} logged study events across your
                        groups
                      </p>
                    </div>
                    <div className="flex items-end gap-2">
                      <span className="h-6 w-2.5 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                      <span className="h-11 w-2.5 rounded-full bg-white" />
                      <span className="h-8 w-2.5 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
