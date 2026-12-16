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
  Calendar,
  LogOut,
  ArrowLeft,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { ThemeToggle } from "@/components/ui/ThemeProvider";
import { BrandLogo } from "@/components/ui/BrandLogo";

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
  const [rotating, setRotating] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<
    Array<{ userId: string; displayName: string }>
  >([]);

  useEffect(() => {
    let active = true;

    const pingPresence = async () => {
      try {
        const res = await fetch(`/api/squads/${squad.id}/presence`, {
          method: "POST",
        });
        if (res.ok && active) {
          const data = await res.json();
          setOnlineUsers(data.onlineUsers ?? []);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void pingPresence();
    const interval = setInterval(() => {
      void pingPresence();
    }, 15_000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [squad.id]);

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
    if (
      !window.confirm(
        "Replace the invite code? The current code will stop working."
      )
    )
      return;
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

  const initials = user.displayName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-transparent px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-7xl">
        <div className="wordly-window overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[225px_1fr]">
            <aside className="rail-sidebar flex flex-col justify-between border-b p-4 lg:min-h-[760px] lg:border-b-0 lg:border-r lg:p-5">
              <div>
                <Link
                  href="/dashboard"
                  className="mb-5 flex items-center gap-2.5 px-2 text-[#2C1E15] dark:text-[#F7EDE2]"
                >
                  <BrandLogo size={36} />
                  <span className="text-sm font-extrabold uppercase tracking-wider dark:font-editorial dark:text-base">
                    TOGETHER
                  </span>
                </Link>

                <Link
                  href="/dashboard"
                  className="mb-4 flex items-center gap-2 rounded-xl border border-[#786252]/30 bg-white/50 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-white dark:border-[#F4B37D]/20 dark:bg-white/5 dark:text-[#F7EDE2] dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Squads
                </Link>

                <nav className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:space-y-1 lg:pb-0">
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
                        className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                          isActive
                            ? "bg-[#FFFBF6] text-[#2C1E15] shadow-xs dark:bg-[#F4B37D] dark:text-[#1B120C]"
                            : "text-[#2C1E15]/80 hover:bg-white/40 hover:text-[#2C1E15] dark:text-[#C2AE9D] dark:hover:bg-white/10 dark:hover:text-[#F7EDE2]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label.toLowerCase()}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="mt-4 hidden items-center justify-center gap-2 rounded-xl bg-[#FFFBF6] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] shadow-2xs transition hover:bg-[#FAF4EC] disabled:opacity-60 dark:border dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10 lg:flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? "Signing out" : "LOG OUT"}
              </button>
            </aside>

            <div className="min-w-0 bg-transparent p-5 sm:p-7">
              <header className="mb-6 flex flex-col justify-between gap-4 border-b border-[#DFD0C0] pb-5 dark:border-[#F4B37D]/20 lg:flex-row lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pill-steel px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider">
                      {squad.subject}
                    </span>
                    {squad.exam_date && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-0.5 text-[11px] font-bold text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]">
                        <Calendar className="h-3 w-3 text-[#C97F49] dark:text-[#F4B37D]" />
                        {squad.exam_date}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-3 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#172C24] dark:text-[#76E7BE]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#2C7A62] dark:bg-[#76E7BE]" />
                      {onlineUsers.length > 0
                        ? `${onlineUsers.length} online now`
                        : "1 online now"}
                    </span>
                  </div>
                  <h1 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-[#2C1E15] dark:font-editorial dark:text-3xl dark:font-semibold dark:text-[#F7EDE2]">
                    {squad.name}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <ThemeToggle />

                  {user.id === squad.owner_id && (
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={handleRotateInvite}
                      className="rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-[#F4B37D]/25 disabled:opacity-50 dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10"
                    >
                      {rotating ? "Rotating…" : "Rotate code"}
                    </button>
                  )}

                  <div className="flex items-center gap-2 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] p-1 pl-3.5 dark:border-[#F4B37D]/25 dark:bg-[#241912]">
                    <span className="text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                      Invite:{" "}
                      <strong className="font-mono text-[#2C1E15] dark:text-[#F7EDE2]">
                        {squad.invite_code}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="inline-flex items-center gap-1 rounded-full bg-[#2C1E15] px-3 py-1 text-[11px] font-bold uppercase text-[#FAF4EC] transition hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="hidden items-center gap-2.5 sm:flex">
                    <div className="text-right leading-tight">
                      <p className="text-xs font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                        {user.displayName}
                      </p>
                      <p className="text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                        student
                      </p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#786252] bg-[#F4B37D] text-xs font-extrabold text-[#2C1E15] dark:border-[#F4B37D]/50 dark:bg-[#362519] dark:text-[#F4B37D]">
                      {initials || "ST"}
                    </span>
                  </div>
                </div>
              </header>

              <main className="min-w-0">{children}</main>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
