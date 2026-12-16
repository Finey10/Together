"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { TopNav } from "@/components/layout/TopNav";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign in failed.");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-md px-4 pb-12">
      <div className="wordly-window overflow-hidden">
        <div className="border-b border-[#263042]/15 bg-[#A5BDD6] p-6 text-[#263042] dark:border-white/10 dark:bg-[#111927] dark:text-[#ECE9E2]">
          <div className="flex items-center gap-3">
            <BrandLogo size={44} />
            <div>
              <h1 className="text-xl font-extrabold uppercase tracking-wide dark:font-editorial dark:text-2xl">
                Sign in to TOGETHER
              </h1>
              <p className="text-xs font-medium text-[#263042]/80 dark:text-[#98A4B7]">
                access your collaborative study squads
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-7 dark:bg-[#0C1018]">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-[#EAB8B8] bg-[#FBEAEA] px-4 py-2.5 text-xs font-semibold text-[#9B2C2C] dark:border-[#F87171]/40 dark:bg-[#2A1419] dark:text-[#FCA5A5]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#263042] bg-[#263042] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-60 dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
            >
              <span>{loading ? "Signing in..." : "Sign in to Workspace"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#5F6D80] dark:text-[#98A4B7]">
            New to TOGETHER?{" "}
            <Link
              href="/auth/sign-up"
              className="font-bold text-[#263042] underline decoration-[#A5BDD6] decoration-2 underline-offset-4 dark:text-[#99C2EC] dark:decoration-[#99C2EC]/50"
            >
              Create a student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[#EDF1F6] dark:bg-[#080B10]">
      <TopNav />
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-[#5F6D80] dark:text-[#98A4B7]">
            Loading...
          </div>
        }
      >
        <SignInForm />
      </Suspense>
    </div>
  );
}
