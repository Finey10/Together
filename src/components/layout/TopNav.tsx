"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, Plus } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeProvider";
import { useState } from "react";

export function TopNav({
  userDisplayName,
}: {
  userDisplayName?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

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

  const initials = userDisplayName
    ? userDisplayName
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-30 border-b border-[#DFD0C0] bg-[#FAF4EC]/75 backdrop-blur-md dark:border-[#F4B37D]/20 dark:bg-[#140E09]/75">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href={userDisplayName ? "/dashboard" : "/"}
          className="flex items-center gap-3"
        >
          <BrandLogo size={38} />
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-extrabold uppercase tracking-wider text-[#2C1E15] dark:font-editorial dark:text-xl dark:tracking-wide dark:text-[#F7EDE2]">
              TOGETHER
            </span>
            <span className="hidden rounded-full border border-[#D49664] bg-[#F4B37D]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2C1E15] dark:border-[#F4B37D]/40 dark:bg-[#2E2016] dark:text-[#F4B37D] sm:inline-flex">
              BLOOM + FAULTLINE
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2.5">
          <ThemeToggle />

          {userDisplayName ? (
            <>
              <Link
                href="/dashboard"
                className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                  pathname === "/dashboard"
                    ? "border border-[#2C1E15] bg-[#2C1E15] text-[#FAF4EC] dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C]"
                    : "text-[#786252] hover:bg-[#F4B37D]/25 hover:text-[#2C1E15] dark:text-[#C2AE9D] dark:hover:bg-white/10 dark:hover:text-[#F7EDE2]"
                }`}
              >
                Dashboard
              </Link>
              <Link
                href="/squads/new"
                className="hidden items-center gap-1.5 rounded-full border border-[#D49664] bg-[#F4B37D] px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-[#EAA36A] dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C] sm:inline-flex"
              >
                <Plus className="h-3.5 w-3.5" />
                New Squad
              </Link>
              <div className="hidden items-center gap-2.5 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] py-1 pl-3 pr-1.5 text-xs dark:border-[#F4B37D]/25 dark:bg-[#241912] sm:flex">
                <div className="text-right leading-tight">
                  <p className="font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                    {userDisplayName}
                  </p>
                  <p className="text-[10px] text-[#786252] dark:text-[#C2AE9D]">
                    student
                  </p>
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#786252] bg-[#F4B37D] text-[10px] font-extrabold text-[#2C1E15] dark:border-[#F4B37D]/50 dark:bg-[#362519] dark:text-[#F4B37D]">
                  {initials || "ST"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3.5 text-[11px] font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-[#F4ECE3] disabled:opacity-50 dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {signingOut ? "..." : "Log out"}
                </span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-[#F4B37D]/25 dark:text-[#F7EDE2] dark:hover:bg-white/10"
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className="inline-flex items-center gap-2 rounded-full border border-[#2C1E15] bg-[#2C1E15] px-5 py-2 text-xs font-bold uppercase tracking-wide text-[#FAF4EC] transition hover:bg-[#1B120C] dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
