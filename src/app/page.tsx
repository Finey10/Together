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
  Calendar,
  Settings,
  BarChart3,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

export default async function LandingPage() {
  const user = await getOptionalServerUser();
  const displayName = user?.displayName ?? null;

  return (
    <div className="min-h-screen bg-[#EDF1F6] dark:bg-[#080B10]">
      <TopNav userDisplayName={displayName} />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <span className="pill-steel inline-flex items-center gap-2 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              study together • grow together
            </span>

            <h1 className="mt-5 text-4xl font-extrabold uppercase tracking-tight text-[#263042] dark:font-editorial dark:text-5xl dark:font-semibold dark:tracking-normal dark:text-[#ECE9E2] sm:text-5xl lg:leading-[1.08]">
              Know what your study squad{" "}
              <span className="rounded-xl bg-[#A5BDD6] px-2.5 py-0.5 text-[#263042] dark:bg-transparent dark:px-0 dark:font-editorial dark:italic dark:text-[#99C2EC]">
                truly knows
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5F6D80] dark:text-[#A4B0C2]">
              TOGETHER pairs a framed collaborative study workspace with the{" "}
              <strong className="font-bold text-[#263042] dark:text-[#ECE9E2]">
                FaultLine Deterministic Engine
              </strong>{" "}
              and{" "}
              <strong className="font-bold text-[#263042] dark:text-[#ECE9E2]">
                Bloom AI Orchestration
              </strong>{" "}
              to expose shared misconceptions before exam day.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={displayName ? "/dashboard" : "/auth/sign-up"}
                className="inline-flex items-center gap-3 rounded-full border-[1.5px] border-[#263042] bg-[#263042] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#1E2736] dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
              >
                {displayName ? "Open Dashboard" : "Create Study Squad"}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/auth/sign-in"
                className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#263042] bg-white px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-[#263042] transition hover:bg-[#A5BDD6]/35 dark:border-white/25 dark:bg-transparent dark:text-[#ECE9E2] dark:hover:bg-white/10"
              >
                Sign in with Invite
              </Link>
            </div>

            <div className="mt-8 grid max-w-md grid-cols-2 gap-3 text-xs">
              <div className="card-surface flex items-center gap-2.5 p-3">
                <Lock className="h-4 w-4 shrink-0 text-[#263042] dark:text-[#99C2EC]" />
                <span className="font-semibold text-[#263042] dark:text-[#ECE9E2]">
                  Sealed server answer keys
                </span>
              </div>
              <div className="card-surface flex items-center gap-2.5 p-3">
                <BookOpenCheck className="h-4 w-4 shrink-0 text-[#263042] dark:text-[#99C2EC]" />
                <span className="font-semibold text-[#263042] dark:text-[#ECE9E2]">
                  Twin-question mastery loop
                </span>
              </div>
            </div>
          </div>

          {/* Framed Workspace Preview (adapts seamlessly between Wordly Light and Obsidian Dark) */}
          <div className="wordly-window overflow-hidden">
            <div className="grid sm:grid-cols-[156px_1fr]">
              <div className="rail-sidebar flex flex-col justify-between border-b p-4 sm:border-b-0 sm:border-r">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#263042] shadow-2xs dark:bg-[#99C2EC] dark:text-[#080B10]">
                    <BarChart3 className="h-3.5 w-3.5" />
                    efficiency
                  </div>
                  <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#263042]/80 dark:text-[#98A4B7]">
                    <Calendar className="h-3.5 w-3.5" />
                    calendar
                  </div>
                  <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#263042]/80 dark:text-[#98A4B7]">
                    <Settings className="h-3.5 w-3.5" />
                    faultline
                  </div>
                </div>

                <div className="mt-6 hidden rounded-xl bg-white px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-wider text-[#263042] dark:border dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2] sm:block">
                  study mode
                </div>
              </div>

              <div className="bg-[#F8FAFC] p-5 dark:bg-[#0C1018]">
                <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-3 dark:border-white/10">
                  <div>
                    <p className="text-sm font-extrabold uppercase tracking-wide text-[#263042] dark:font-editorial dark:text-base dark:text-[#ECE9E2]">
                      COURSE ACTIVITY
                    </p>
                    <p className="text-[11px] text-[#5F6D80] dark:text-[#98A4B7]">
                      operating systems • live squad diagnostic
                    </p>
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#8DA8C4] bg-[#A5BDD6] text-sm font-bold text-[#263042] dark:border-[#99C2EC]/40 dark:bg-[#162235] dark:text-[#99C2EC]">
                    +
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
                  <div className="space-y-2.5">
                    <div className="card-steel p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold uppercase">
                            DEADLOCK ROUND
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            5/5 private answers locked
                          </p>
                        </div>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]">
                          10
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/50 dark:bg-white/15">
                          <div className="h-full w-4/5 rounded-full bg-[#263042] dark:bg-[#99C2EC]" />
                        </div>
                        <span className="text-[10px] font-bold">next →</span>
                      </div>
                    </div>

                    <div className="card-charcoal p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold uppercase">
                            BLOOM RESOLUTION
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-300">
                            cited from notes p. 14
                          </p>
                        </div>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#263042] dark:border dark:border-white/20 dark:bg-transparent dark:text-[#ECE9E2]">
                          21
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                          <div className="h-full w-3/5 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                        </div>
                        <span className="text-[10px] font-bold text-slate-200">
                          next →
                        </span>
                      </div>
                    </div>

                    <div className="card-steel p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold uppercase">
                            TWIN RETEST
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            post-discussion check
                          </p>
                        </div>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]">
                          03
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#263042] dark:text-[#ECE9E2]">
                        MY LEARNING
                      </p>
                      <div className="mt-2.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                              DEADLOCKS
                            </p>
                            <p className="text-[10px] text-[#5F6D80] dark:text-[#98A4B7]">
                              needs twin check
                            </p>
                          </div>
                          <ProgressRing percent={35} size={40} strokeWidth={4} />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-extrabold uppercase text-[#263042] dark:text-[#ECE9E2]">
                              SCHEDULING
                            </p>
                            <p className="text-[10px] text-[#5F6D80] dark:text-[#98A4B7]">
                              solid mastery
                            </p>
                          </div>
                          <ProgressRing percent={85} size={40} strokeWidth={4} />
                        </div>
                      </div>
                    </div>

                    <div className="card-charcoal p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#A5BDD6] dark:text-[#99C2EC]">
                        SQUAD ACTIVITY
                      </p>
                      <div className="mt-2 flex items-end justify-between">
                        <div>
                          <p className="text-base font-extrabold tabular-nums">
                            4 H 20 MIN
                          </p>
                          <p className="text-[10px] text-slate-300">
                            verified group study
                          </p>
                        </div>
                        <div className="flex items-end gap-1.5">
                          <span className="h-5 w-2 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                          <span className="h-8 w-2 rounded-full bg-white" />
                          <span className="h-6 w-2 rounded-full bg-[#A5BDD6] dark:bg-[#99C2EC]" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Section: White in Light Mode, Warm Editorial Bone (#ECE9E2) in Dark Mode (like section 02 УСЛУГИ) */}
      <section className="border-t border-[#CBD5E1] bg-white py-14 dark:border-white/10 dark:bg-[#ECE9E2] dark:text-[#080B10]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-baseline gap-4">
              <span className="text-xs font-bold text-[#5F6D80] dark:text-[#5F6D80]">
                (02)
              </span>
              <div>
                <span className="pill-steel inline-block px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider dark:hidden">
                  system architecture
                </span>
                <h2 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-[#263042] dark:mt-0 dark:font-editorial dark:text-4xl dark:font-semibold dark:text-[#080B10]">
                  Built for serious exam preparation
                </h2>
              </div>
            </div>
            <p className="max-w-md text-xs text-[#5F6D80] dark:text-[#3A4352]">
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
              const isDarkCard = item.variant === "charcoal";
              return (
                <div
                  key={item.num}
                  className={`flex flex-col justify-between p-5 ${
                    isDarkCard
                      ? "card-charcoal dark:bg-[#080B10]"
                      : "card-steel dark:bg-[#111927] dark:text-[#ECE9E2]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          isDarkCard
                            ? "bg-white text-[#263042] dark:border dark:border-white/20 dark:bg-transparent dark:text-[#99C2EC]"
                            : "bg-white text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]"
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                          isDarkCard
                            ? "bg-white text-[#263042] dark:bg-white/10 dark:text-[#ECE9E2]"
                            : "bg-white text-[#263042] dark:bg-[#99C2EC] dark:text-[#080B10]"
                        }`}
                      >
                        {item.num}
                      </span>
                    </div>
                    <h3
                      className={`mt-4 text-sm font-extrabold uppercase ${
                        isDarkCard
                          ? "text-white dark:font-editorial dark:text-lg dark:text-[#ECE9E2]"
                          : "text-[#263042] dark:font-editorial dark:text-lg dark:text-[#ECE9E2]"
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isDarkCard
                          ? "text-slate-300"
                          : "text-[#263042]/85 dark:text-[#A4B0C2]"
                      }`}
                    >
                      {item.desc}
                    </p>
                  </div>
                  <div className="mt-5 flex justify-end">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                        isDarkCard
                          ? "border-white/30 text-white"
                          : "border-[#263042]/30 text-[#263042] dark:border-[#99C2EC]/40 dark:text-[#99C2EC]"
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

      {/* Bottom Nocturnal CTA Band */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="card-surface flex flex-col items-start justify-between gap-4 bg-[#F8FAFC] p-6 dark:border-white/15 dark:bg-[#0D131E] sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#8DA8C4] bg-[#A5BDD6] text-[#263042] dark:border-[#99C2EC]/40 dark:bg-[#172336] dark:text-[#99C2EC]">
                <FileCheck2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold uppercase text-[#263042] dark:font-editorial dark:text-lg dark:text-[#ECE9E2]">
                  Strict Privacy & Verification Guarantees
                </p>
                <p className="text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                  Firestore Security Rules isolate answer keys on the server;
                  students never see peers’ individual answers.
                </p>
              </div>
            </div>
            <Link
              href={displayName ? "/dashboard" : "/auth/sign-up"}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#1E2736] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
            >
              Launch Workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
