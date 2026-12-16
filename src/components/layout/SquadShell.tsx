"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  CheckSquare,
  ShieldAlert,
  Grid3X3,
  FileCheck2,
  Sparkles,
  Copy,
  Check,
  Users,
} from "lucide-react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { TopNav } from "@/components/layout/TopNav";
import {
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { useToast } from "@/components/ui/ToastProvider";

interface SquadShellProps {
  squad: {
    id: string;
    name: string;
    subject: string;
    invite_code: string;
    owner_id: string;
    exam_date: string | null;
  };
  user: {
    id: string;
    displayName: string;
  };
  children: React.ReactNode;
}

export function SquadShell({ squad, user, children }: SquadShellProps) {
  const router = useRouter();
  const [rotating, setRotating] = useState(false);
  const pathname = usePathname();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<
    Array<{ userId: string; displayName: string }>
  >([]);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;

    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    const presenceId = `${squad.id}_${user.id}`;
    const presenceRef = doc(db, "squad_presence", presenceId);

    const writePresence = async () => {
      if (!auth.currentUser) return;
      try {
        await setDoc(
          presenceRef,
          {
            squad_id: squad.id,
            user_id: user.id,
            display_name: user.displayName,
            last_seen: Date.now(),
          },
          { merge: true }
        );
      } catch {
        // Ignore if client auth hasn't hydrated yet
      }
    };

    void writePresence();
    const heartbeat = setInterval(() => {
      void writePresence();
    }, 25_000);

    const q = query(
      collection(db, "squad_presence"),
      where("squad_id", "==", squad.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const cutoff = Date.now() - 65_000;
        const active: Array<{ userId: string; displayName: string }> = [];
        snap.docs.forEach((d) => {
          const data = d.data();
          if (Number(data.last_seen ?? 0) >= cutoff) {
            active.push({
              userId: data.user_id as string,
              displayName: data.display_name as string,
            });
          }
        });
        setOnlineUsers(active);
      },
      () => {
        // Graceful fallback if Firestore client rules/auth aren't active
      }
    );

    return () => {
      clearInterval(heartbeat);
      unsub();
      if (auth.currentUser) {
        void deleteDoc(presenceRef).catch(() => undefined);
      }
    };
  }, [squad.id, user.id, user.displayName]);

  const navItems = [
    {
      label: "Overview",
      href: `/squads/${squad.id}`,
      icon: LayoutDashboard,
      exact: true,
    },
    { label: "Topics", href: `/squads/${squad.id}/topics`, icon: BookOpen },
    {
      label: "Materials",
      href: `/squads/${squad.id}/materials`,
      icon: FileText,
    },
    {
      label: "Assessments",
      href: `/squads/${squad.id}/assessments`,
      icon: CheckSquare,
    },
    {
      label: "FaultLine",
      href: `/squads/${squad.id}/faultline`,
      icon: ShieldAlert,
    },
    { label: "Heatmap", href: `/squads/${squad.id}/heatmap`, icon: Grid3X3 },
    {
      label: "Resolution Notes",
      href: `/squads/${squad.id}/notes`,
      icon: FileCheck2,
    },
    { label: "Bloom", href: `/squads/${squad.id}/bloom`, icon: Sparkles },
  ];

  const handleRotateInvite = async () => {
    if (!window.confirm("Replace the invite code? The current code will stop working.")) return;
    setRotating(true);
    try {
      const response = await fetch(`/api/squads/${squad.id}/invite/rotate`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Rotation failed");
      setCopied(false);
      router.refresh();
      pushToast("New invite code created. It expires in 7 days.", "success");
    } catch {
      pushToast("Could not rotate the invite code.", "error");
    } finally {
      setRotating(false);
    }
  };

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(squad.invite_code);
    setCopied(true);
    pushToast("Invite code copied to clipboard", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F7F7FC]">
      <TopNav userDisplayName={user.displayName} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#E8EEF2] bg-white p-5 shadow-xs sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#6D4AFF]/10 px-2.5 py-0.5 text-xs font-semibold text-[#6D4AFF]">
                {squad.subject}
              </span>
              {squad.exam_date && (
                <span className="rounded-md bg-[#F7F7FC] px-2.5 py-0.5 text-xs font-medium text-[#163B57] border border-[#E8EEF2]">
                  Exam: {squad.exam_date}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#76E7BE]/25 px-2.5 py-0.5 text-xs font-semibold text-[#102A42]">
                <Users className="h-3.5 w-3.5 text-[#299A78]" />
                {onlineUsers.length > 0
                  ? `${onlineUsers.length} online now`
                  : "Realtime ready"}
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#102A42]">
              {squad.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user.id === squad.owner_id && (
              <button
                type="button"
                disabled={rotating}
                onClick={handleRotateInvite}
                className="rounded-xl border border-[#E8EEF2] px-3 py-2 text-xs font-semibold text-[#102A42] hover:bg-[#F7F7FC]"
              >
                {rotating ? "Rotating…" : "Rotate code"}
              </button>
            )}
            <div className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs">
              <span className="text-slate-500">Invite Code: </span>
              <span className="font-mono font-bold text-[#102A42]">
                {squad.invite_code}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EEF2] bg-white px-3 py-2 text-xs font-semibold text-[#102A42] hover:bg-[#F7F7FC]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#299A78]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_1fr]">
          <aside className="flex flex-row gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href) ||
                  (item.label === "Assessments" &&
                    pathname.includes("/rounds/"));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#6D4AFF] text-white shadow-xs"
                      : "text-[#163B57] hover:bg-white hover:text-[#102A42]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </aside>

          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
