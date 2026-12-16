import Link from "next/link";
import {
  ShieldAlert,
  Sparkles,
  Grid3X3,
  FileCheck2,
  ArrowRight,
  ArrowUpRight,
  Lock,
  BookOpenCheck,
  Users,
  Sun,
  Moon,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

export default async function LandingPage() {
  const user = await getOptionalServerUser();
  const displayName = user?.displayName ?? null;

  return (
    <div className="min-h-screen bg-transparent">
      <TopNav userDisplayName={displayName} />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <span className="pill-steel inline-flex items-center gap-2 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              study together • grow together
            </span>

            <h1 className="mt-5 text-4xl font-extrabold uppercase tracking-tight text-[#2C1E15] dark:font-editorial dark:text-5xl dark:font-semibold dark:tracking-normal dark:text-[#F7EDE2] sm:text-5xl lg:leading-[1.08]">
              Know what your study squad{" "}
              <span className="rounded-xl bg-[#F4B37D] px-2.5 py-0.5 text-[#2C1E15] dark:bg-transparent dark:px-0 dark:font-editorial dark:italic dark:text-[#F4B37D]">
                truly knows
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
              TOGETHER pairs a warm, distraction-free collaborative workspace
              with the{" "}
              <strong className="font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                FaultLine Deterministic Engine
              </strong>{" "}
              and{" "}
              <strong className="font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                Bloom AI Orchestration
              </strong>{" "}
              to expose shared misconceptions from dawn study sessions to night
              revisions.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={displayName ? "/dashboard" : "/auth/sign-up"}
                className="inline-flex items-center gap-3 rounded-full border border-[#2C1E15] bg-[#2C1E15] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] shadow-sm transition hover:bg-[#1B120C] dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
              >
                {displayName ? "Open Dashboard" : "Create Study Squad"}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/auth/sign-in"
                className="inline-flex items-center gap-2 rounded-full border border-[#786252]/40 bg-[#FFFBF6]/80 px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] transition hover:bg-[#F4B37D]/25 dark:border-[#F4B37D]/35 dark:bg-transparent dark:text-[#F7EDE2] dark:hover:bg-white/10"
              >
                Sign in with Invite
              </Link>
            </div>

            <div className="mt-8 grid max-w-md grid-cols-2 gap-3 text-xs">
              <div className="card-surface flex items-center gap-2.5 p-3">
                <Lock className="h-4 w-4 shrink-0 text-[#C97F49] dark:text-[#F4B37D]" />
                <span className="font-semibold text-[#2C1E15] dark:text-[#F7EDE2]">
                  Sealed server answer keys
                </span>
              </div>
              <div className="card-surface flex items-center gap-2.5 p-3">
                <BookOpenCheck className="h-4 w-4 shrink-0 text-[#5B609A] dark:text-[#7A7FB8]" />
                <span className="font-semibold text-[#2C1E15] dark:text-[#F7EDE2]">
                  Twin-question mastery loop
                </span>
              </div>
            </div>
          </div>

          {/* Dawn-to-Night Circadian Sanctuary Preview Panel */}
          <div className="wordly-window relative overflow-hidden p-6">
            {/* Corner Bracket Accents */}
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#786252] dark:text-[#C2AE9D]">
              <span>⌜ Diagnostic Cycle</span>
              <span>Bloom AI Auto ⌝</span>
            </div>

            {/* 4-Stage Cards mirroring Dawn / Day / Evening / Night */}
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              {[
                {
                  label: "1. Topics",
                  sub: "Syllabus",
                  bg: "bg-gradient-to-b from-[#F4B37D]/45 to-[#8C5E3C]/30 border-[#F4B37D]/50",
                },
                {
                  label: "2. Notes",
                  sub: "PDF RAG",
                  bg: "bg-gradient-to-b from-[#EBD3B9]/40 to-[#786252]/30 border-[#D8C3AE]/50",
                },
                {
                  label: "3. Quiz",
                  sub: "FaultLine",
                  bg: "bg-gradient-to-b from-[#7A7FB8]/40 to-[#3C437A]/40 border-[#7A7FB8]/50",
                },
                {
                  label: "4. Twin",
                  sub: "Mastery",
                  bg: "bg-gradient-to-b from-[#3C437A]/55 to-[#1E2246]/65 border-[#7A7FB8]/40",
                },
              ].map((stage) => (
                <div
                  key={stage.label}
                  className={`rounded-xl border p-3 text-center backdrop-blur-sm ${stage.bg}`}
                >
                  <p className="text-[11px] font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                    {stage.label}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#786252] dark:text-[#C2AE9D]">
                    {stage.sub}
                  </p>
                </div>
              ))}
            </div>

            {/* Semicircular Dawn-to-Night Arc Dial */}
            <div className="mt-6 flex flex-col items-center">
              <div className="relative h-32 w-64">
                <svg viewBox="0 0 220 115" className="h-full w-full">
                  <path
                    d="M 22 104 A 88 88 0 0 1 110 16"
                    fill="none"
                    stroke="#F4B37D"
                    strokeWidth="26"
                    strokeLinecap="butt"
                  />
                  <path
                    d="M 110 16 A 88 88 0 0 1 182 54"
                    fill="none"
                    stroke="#7A7FB8"
                    strokeWidth="26"
                    strokeLinecap="butt"
                  />
                  <path
                    d="M 182 54 A 88 88 0 0 1 198 104"
                    fill="none"
                    stroke="#3C437A"
                    strokeWidth="26"
                    strokeLinecap="butt"
                  />
                </svg>

                <div className="absolute inset-x-0 bottom-2 grid grid-cols-2 divide-x divide-[#DFD0C0] px-10 text-center dark:divide-[#F4B37D]/25">
                  <div className="flex flex-col items-center pr-2">
                    <Sun className="h-4 w-4 text-[#C97F49] dark:text-[#F4B37D]" />
                    <span className="mt-1 text-[11px] font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                      Focus
                    </span>
                  </div>
                  <div className="flex flex-col items-center pl-2">
                    <Moon className="h-4 w-4 text-[#3C437A] dark:text-[#7A7FB8]" />
                    <span className="mt-1 text-[11px] font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                      Review
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-1 flex w-64 items-center justify-between text-xs font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                <span>Dawn</span>
                <span>Night</span>
              </div>
            </div>

            {/* Bottom AI Auto Glowing Squircle + Diagnostics Summary */}
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#DFD0C0] pt-5 dark:border-[#F4B37D]/20">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C97F49] dark:text-[#F4B37D]">
                  Operating Systems • Deadlocks
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                  Shared Blind Spot → Twin Retest Verified
                </p>
                <p className="text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                  Cited from Lecture Notes p. 14 • Approved by squad
                </p>
              </div>

              <div className="ai-glow-box flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl text-center">
                <span className="text-sm font-extrabold text-[#2C1E15] dark:text-[#F7EDE2]">
                  AI
                </span>
                <span className="text-[10px] font-semibold text-[#786252] dark:text-[#C2AE9D]">
                  Auto
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Section */}
      <section className="border-t border-[#DFD0C0] bg-[#FFFBF6]/75 py-14 backdrop-blur-md dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="pill-steel inline-block px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                system architecture
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold uppercase tracking-tight text-[#2C1E15] dark:font-editorial dark:text-3xl dark:font-semibold dark:text-[#F7EDE2]">
                Built for serious exam preparation
              </h2>
            </div>
            <p className="max-w-md text-xs text-[#786252] dark:text-[#C2AE9D]">
              Every module keeps your squad aligned from syllabus upload to
              verified mastery.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: "01",
                icon: Users,
                title: "TOGETHER WORKSPACE",
                desc: "Private squad rooms, syllabus topic trees, and page-indexed PDF study materials.",
                variant: "steel" as const,
              },
              {
                num: "02",
                icon: ShieldAlert,
                title: "FAULTLINE ENGINE",
                desc: "Server-controlled reveal with anonymous distributions, twin checks, and peer explainer matching.",
                variant: "charcoal" as const,
              },
              {
                num: "03",
                icon: Sparkles,
                title: "BLOOM ORCHESTRATOR",
                desc: "Generates and independently verifies MCQs without seeing answer keys, citing real PDF pages.",
                variant: "steel" as const,
              },
              {
                num: "04",
                icon: Grid3X3,
                title: "HEATMAP & NOTES",
                desc: "Multi-round topic status heatmap and versioned Resolution Notes approved by the squad.",
                variant: "charcoal" as const,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isTwilight = item.variant === "charcoal";
              return (
                <div
                  key={item.num}
                  className={`flex flex-col justify-between p-5 ${
                    isTwilight ? "card-charcoal" : "card-steel"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          isTwilight
                            ? "bg-white/15 text-[#F7EDE2]"
                            : "bg-[#FFFBF6]/85 text-[#2C1E15] dark:bg-[#F4B37D] dark:text-[#1B120C]"
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                          isTwilight
                            ? "bg-white/15 text-[#F7EDE2]"
                            : "bg-[#FFFBF6]/85 text-[#2C1E15] dark:bg-[#F4B37D]/25 dark:text-[#F4B37D]"
                        }`}
                      >
                        {item.num}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-extrabold uppercase dark:font-editorial dark:text-lg">
                      {item.title}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isTwilight
                          ? "text-[#D7D9F2]"
                          : "text-[#2C1E15]/85 dark:text-[#D8C5B4]"
                      }`}
                    >
                      {item.desc}
                    </p>
                  </div>
                  <div className="mt-5 flex justify-end">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                        isTwilight
                          ? "border-white/30 text-[#F7EDE2]"
                          : "border-[#2C1E15]/30 text-[#2C1E15] dark:border-[#F4B37D]/45 dark:text-[#F4B37D]"
                      }`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="card-surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D49664] bg-[#F4B37D] text-[#2C1E15]">
                <FileCheck2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold uppercase text-[#2C1E15] dark:font-editorial dark:text-lg dark:text-[#F7EDE2]">
                  Strict Privacy & Verification Guarantees
                </p>
                <p className="text-xs text-[#786252] dark:text-[#C2AE9D]">
                  Firestore Security Rules isolate answer keys on the server;
                  students never see peers’ individual answers.
                </p>
              </div>
            </div>
            <Link
              href={displayName ? "/dashboard" : "/auth/sign-up"}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
            >
              Launch Workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
