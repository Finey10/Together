"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { TopNav } from "@/components/layout/TopNav";

export default function SignUpPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <TopNav />
      <div className="mx-auto mt-10 max-w-md px-4 pb-12">
        <div className="wordly-window overflow-hidden">
          <div className="border-b border-[#DFD0C0] bg-gradient-to-r from-[#F4B37D]/45 to-[#7A7FB8]/25 p-6 text-[#2C1E15] dark:border-[#F4B37D]/20 dark:from-[#342317] dark:to-[#22243E] dark:text-[#F7EDE2]">
            <div className="flex items-center gap-3">
              <BrandLogo size={44} />
              <div>
                <h1 className="text-xl font-extrabold uppercase tracking-wide dark:font-editorial dark:text-2xl">
                  Create your account
                </h1>
                <p className="text-xs font-medium text-[#786252] dark:text-[#C2AE9D]">
                  join or launch an exam study squad
                </p>
              </div>
            </div>
          </div>

          <div className="p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="displayName"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]"
                >
                  Full Name
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ananya Sharma"
                  className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]"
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
                  className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]"
                >
                  Password (min 6 chars)
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-[#EAB8B8] bg-[#FBEAEA] px-4 py-2.5 text-xs font-semibold text-[#9B2C2C] dark:border-[#F87171]/40 dark:bg-[#361A18] dark:text-[#FCA5A5]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#2C1E15] bg-[#2C1E15] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-60 dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
              >
                <span>
                  {loading ? "Creating account..." : "Create Account"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-[#786252] dark:text-[#C2AE9D]">
              Already registered?{" "}
              <Link
                href="/auth/sign-in"
                className="font-bold text-[#2C1E15] underline decoration-[#F4B37D] decoration-2 underline-offset-4 dark:text-[#F4B37D]"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
