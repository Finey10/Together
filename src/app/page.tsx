import Link from "next/link";
import {
  ShieldAlert,
  Sparkles,
  Grid3X3,
  FileCheck2,
  ArrowRight,
  Lock,
  BookOpenCheck,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { getOptionalServerUser } from "@/lib/auth/squad-auth";

export default async function LandingPage() {
  const user = await getOptionalServerUser();
  const displayName = user?.displayName ?? null;

  return (
    <div className="min-h-screen bg-[#F7F7FC]">
      <TopNav userDisplayName={displayName} />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E8EEF2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#6D4AFF] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5" />
              Study Together. Understand Better. Grow Together.
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#102A42] sm:text-5xl lg:leading-[1.12]">
              Know what your study group truly understands — and where misconceptions hide.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-[#163B57]">
              TOGETHER combines a private study workspace, the{" "}
              <strong className="font-semibold text-[#102A42]">
                FaultLine Deterministic Engine
              </strong>
              , and{" "}
              <strong className="font-semibold text-[#102A42]">
                Bloom AI Orchestration
              </strong>{" "}
              to expose shared blind spots before exam day and turn them into verified group knowledge.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={displayName ? "/dashboard" : "/auth/sign-up"}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D4AFF] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#5B38E8]"
              >
                {displayName ? "Go to Dashboard" : "Create Study Squad"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/auth/sign-in"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8EEF2] bg-white px-6 py-3 text-sm font-semibold text-[#102A42] hover:bg-slate-50"
              >
                Sign in with Invite Code
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EEF2] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#E8EEF2] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6D4AFF]">
                  FaultLine Live Diagnostic Loop
                </p>
                <p className="mt-0.5 text-base font-bold text-[#102A42]">
                  Operating Systems — Deadlocks
                </p>
              </div>
              <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 border border-rose-200">
                Shared Blind Spot Detected
              </span>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-start gap-3 rounded-xl bg-[#F7F7FC] p-3.5 border border-[#E8EEF2]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AFF]" />
                <div>
                  <p className="font-semibold text-[#102A42]">
                    1. Private Answer + Confidence Submission
                  </p>
                  <p className="text-xs text-[#163B57]">
                    No student sees teammates’ answers or keys until the round locks atomically.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-[#F7F7FC] p-3.5 border border-[#E8EEF2]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold text-[#102A42]">
                    2. Deterministic Misconception Classification
                  </p>
                  <p className="text-xs text-[#163B57]">
                    Pure TypeScript engine separates Solid, Fragile, Knowledge Gap, Split, and Shared Blind Spot.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-[#F7F7FC] p-3.5 border border-[#E8EEF2]">
                <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#299A78]" />
                <div>
                  <p className="font-semibold text-[#102A42]">
                    3. Bloom Source-Grounded Resolution & Twin Retest
                  </p>
                  <p className="text-xs text-[#163B57]">
                    Bloom cites exact PDF pages, proposes a Resolution Note for approval, and tests an isomorphic Twin Question.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#E8EEF2] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#102A42]">
              Built for serious examination prep, not passive file sharing
            </h2>
            <p className="mt-2 text-sm text-[#163B57]">
              Three tightly integrated systems keep your squad focused on conceptual mastery.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E8EEF2] bg-[#F7F7FC] p-5">
              <Users className="h-6 w-6 text-[#6D4AFF]" />
              <h3 className="mt-3 text-base font-bold text-[#102A42]">
                TOGETHER Workspace
              </h3>
              <p className="mt-1.5 text-sm text-[#163B57]">
                Private squad rooms, syllabus topic trees, and page-indexed PDF study materials.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8EEF2] bg-[#F7F7FC] p-5">
              <ShieldAlert className="h-6 w-6 text-[#299A78]" />
              <h3 className="mt-3 text-base font-bold text-[#102A42]">
                FaultLine Engine
              </h3>
              <p className="mt-1.5 text-sm text-[#163B57]">
                Server-controlled reveal with anonymous distributions, twin checks, and peer explainer matching.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8EEF2] bg-[#F7F7FC] p-5">
              <Sparkles className="h-6 w-6 text-[#6D4AFF]" />
              <h3 className="mt-3 text-base font-bold text-[#102A42]">
                Bloom Orchestrator
              </h3>
              <p className="mt-1.5 text-sm text-[#163B57]">
                Generates and independently verifies MCQs without seeing answer keys, citing real PDF pages.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8EEF2] bg-[#F7F7FC] p-5">
              <Grid3X3 className="h-6 w-6 text-[#299A78]" />
              <h3 className="mt-3 text-base font-bold text-[#102A42]">
                Heatmap & Notes
              </h3>
              <p className="mt-1.5 text-sm text-[#163B57]">
                Multi-round topic status heatmap and versioned Resolution Notes approved by the squad.
              </p>
            </div>
          </div>

          <div className="mt-10 flex items-center gap-3 rounded-2xl border border-[#E8EEF2] bg-[#102A42] p-6 text-white">
            <FileCheck2 className="h-6 w-6 shrink-0 text-[#76E7BE]" />
            <div className="flex-1">
              <p className="text-sm font-semibold">
                Strict Privacy & Verification Guarantees
              </p>
              <p className="text-xs text-slate-300">
                Firestore Security Rules isolate answer keys on the server; students never see peers’ individual answers.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
