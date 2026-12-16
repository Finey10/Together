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
    <header className="sticky top-0 z-30 border-b border-[#CBD5E1] bg-[#F8FAFC]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#080B10]/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href={userDisplayName ? "/dashboard" : "/"}
          className="flex items-center gap-3"
        >
          <BrandLogo size={38} />
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-extrabold uppercase tracking-wider text-[#263042] dark:font-editorial dark:text-xl dark:tracking-wide dark:text-[#ECE9E2]">
              TOGETHER
            </span>
            <span className="hidden rounded-full border border-[#8DA8C4] bg-[#A5BDD6]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#263042] dark:border-[#99C2EC]/30 dark:bg-[#141E2E] dark:text-[#99C2EC] sm:inline-flex">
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
                    ? "border border-[#263042] bg-[#263042] text-white dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10]"
                    : "text-[#5F6D80] hover:bg-[#DCE7F3]/60 hover:text-[#263042] dark:text-[#98A4B7] dark:hover:bg-white/10 dark:hover:text-[#ECE9E2]"
                }`}
              >
                Dashboard
              </Link>
              <Link
                href="/squads/new"
                className="hidden items-center gap-1.5 rounded-full border border-[#8DA8C4] bg-[#A5BDD6] px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-[#263042] transition hover:bg-[#95B0CD] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4] sm:inline-flex"
              >
                <Plus className="h-3.5 w-3.5" />
                New Squad
              </Link>
              <div className="hidden items-center gap-2.5 rounded-full border border-[#CBD5E1] bg-white py-1 pl-3 pr-1.5 text-xs dark:border-white/15 dark:bg-[#111826] sm:flex">
                <div className="text-right leading-tight">
                  <p className="font-bold text-[#263042] dark:text-[#ECE9E2]">
                    {userDisplayName}
                  </p>
                  <p className="text-[10px] text-[#5F6D80] dark:text-[#98A4B7]">
                    student
                  </p>
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#263042] bg-[#A5BDD6] text-[10px] font-extrabold text-[#263042] dark:border-[#99C2EC] dark:bg-[#182438] dark:text-[#99C2EC]">
                  {initials || "ST"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3.5 text-[11px] font-bold uppercase tracking-wide text-[#263042] transition hover:bg-[#EDF1F6] disabled:opacity-50 dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2] dark:hover:bg-white/10"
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
                className="rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#263042] transition hover:bg-[#DCE7F3]/60 dark:text-[#ECE9E2] dark:hover:bg-white/10"
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className="inline-flex items-center gap-2 rounded-full border border-[#263042] bg-[#263042] px-5 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#1E2736] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B3D4F5]"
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
