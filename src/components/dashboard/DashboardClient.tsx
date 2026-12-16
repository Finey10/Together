"use client";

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
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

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

  const squadNameMap = new Map(initialSquads.map((s) => [s.id, s.name]));
  const upcomingExams = initialSquads
    .filter((s) => Boolean(s.exam_date))
    .sort((a, b) => (a.exam_date ?? "").localeCompare(b.exam_date ?? ""));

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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A42]">
            Welcome back, {user.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#163B57]">
            Manage your study squads, join peers by invite code, and track collective readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleToggleOptIn}
            disabled={savingOptIn}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E8EEF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#163B57] hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#299A78]" />
            Peer Explainer: {optIn ? "Opted In" : "Opted Out"}
          </button>
          <Link
            href="/squads/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D4AFF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#5B38E8]"
          >
            <Plus className="h-4 w-4" />
            Create Squad
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card-surface p-5">
            <h2 className="text-base font-bold text-[#102A42]">
              Join a Study Squad
            </h2>
            <p className="mt-0.5 text-xs text-[#163B57]">
              Enter the squad invite code shared by a teammate (for example, TG-A1B2C3).
            </p>
            <form
              onSubmit={handleJoinSquad}
              className="mt-3.5 flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Enter invite code..."
                  className="w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] py-2.5 pl-9 pr-3.5 text-sm uppercase text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={joining || !inviteCode.trim()}
                className="rounded-xl bg-[#102A42] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163B57] disabled:opacity-50"
              >
                {joining ? "Joining..." : "Join Squad"}
              </button>
            </form>
          </div>

          <div>
            <h2 className="mb-3 text-base font-bold text-[#102A42]">
              My Study Squads ({initialSquads.length})
            </h2>

            {initialSquads.length === 0 ? (
              <div className="card-surface p-10 text-center">
                <Users className="mx-auto h-10 w-10 text-[#6D4AFF]/60" />
                <h3 className="mt-3 text-base font-bold text-[#102A42]">
                  No study squads yet
                </h3>
                <p className="mt-1 text-sm text-[#163B57]">
                  Create your first squad for an upcoming exam or join one with an invite code above.
                </p>
                <Link
                  href="/squads/new"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6D4AFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5B38E8]"
                >
                  <Plus className="h-4 w-4" /> Create Squad
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {initialSquads.map((squad) => (
                  <Link
                    key={squad.id}
                    href={`/squads/${squad.id}`}
                    className="card-surface group flex flex-col justify-between p-5 transition-all hover:border-[#6D4AFF]/40 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#6D4AFF]/10 px-2.5 py-0.5 text-xs font-semibold text-[#6D4AFF]">
                          {squad.subject}
                        </span>
                        <span className="rounded-md bg-[#F7F7FC] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#163B57]">
                          {squad.role}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-[#102A42] group-hover:text-[#6D4AFF]">
                        {squad.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#163B57]">
                        {squad.description || "Collaborative exam preparation workspace."}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E8EEF2] pt-3 text-xs text-[#163B57]">
                      <span className="font-mono font-semibold">
                        {squad.invite_code}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF]">
                        Open workspace <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-surface p-5">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#102A42]">
                Upcoming Examinations
              </h2>
            </div>
            {upcomingExams.length === 0 ? (
              <p className="mt-3 text-xs text-[#163B57]">
                Add an exam date when creating a squad to track countdowns here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {upcomingExams.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#102A42]">{s.subject}</p>
                      <p className="text-[#163B57]">{s.name}</p>
                    </div>
                    <span className="rounded-md bg-white px-2.5 py-1 font-semibold text-[#6D4AFF] border border-[#E8EEF2]">
                      {s.exam_date}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card-surface p-5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#299A78]" />
              <h2 className="text-base font-bold text-[#102A42]">
                Recent Study Activity
              </h2>
            </div>
            {activities.length === 0 ? (
              <p className="mt-3 text-xs text-[#163B57]">
                Squad uploads, assessments, and approved resolution notes will appear here.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {activities.map((act) => (
                  <li
                    key={act.id}
                    className="border-l-2 border-[#6D4AFF]/40 pl-3 text-xs"
                  >
                    <p className="font-medium text-[#102A42]">{act.summary}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {squadNameMap.get(act.squad_id) ?? "Squad"} •{" "}
                      {new Date(act.created_at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
