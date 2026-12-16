"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Users, Sparkles } from "lucide-react";
import { signOut } from "firebase/auth";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { useState } from "react";

export function TopNav({
  userDisplayName,
}: {
  userDisplayName?: string | null;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (isFirebaseClientConfigured()) {
        await signOut(getFirebaseAuth());
      }
      await fetch("/api/auth/session", { method: "DELETE" });
      router.push("/auth/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8EEF2] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href={userDisplayName ? "/dashboard" : "/"}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6D4AFF] text-white shadow-sm">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-[#102A42]">
              TOGETHER
            </span>
            <span className="ml-2 hidden rounded-md bg-[#F7F7FC] px-2 py-0.5 text-[11px] font-medium text-[#6D4AFF] sm:inline-flex items-center gap-1 border border-[#E8EEF2]">
              <Sparkles className="h-3 w-3" /> BLOOM + FAULTLINE
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-3">
          {userDisplayName ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#163B57] hover:bg-[#F7F7FC]"
              >
                Dashboard
              </Link>
              <Link
                href="/squads/new"
                className="hidden rounded-lg bg-[#6D4AFF] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#5B38E8] sm:inline-flex"
              >
                New Squad
              </Link>
              <div className="hidden items-center gap-2 rounded-full border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-1 text-xs font-semibold text-[#102A42] sm:flex">
                <span className="h-2 w-2 rounded-full bg-[#299A78]" />
                {userDisplayName}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EEF2] px-3 py-1.5 text-sm font-medium text-[#102A42] hover:bg-slate-50 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {signingOut ? "Signing out..." : "Sign out"}
                </span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#102A42] hover:bg-[#F7F7FC]"
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className="rounded-lg bg-[#6D4AFF] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#5B38E8]"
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
