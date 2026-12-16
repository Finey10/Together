"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { TopNav } from "@/components/layout/TopNav";
import { useToast } from "@/components/ui/ToastProvider";

export default function NewSquadPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [examDate, setExamDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subject,
          description,
          examDate: examDate || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Failed to create squad", "error");
        return;
      }

      pushToast(`Squad "${data.squad.name}" created!`, "success");
      router.push(`/squads/${data.squad.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EDF1F6] dark:bg-[#080B10]">
      <TopNav />
      <div className="mx-auto max-w-xl px-4 py-10">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#263042] transition hover:bg-[#A5BDD6]/35 dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2] dark:hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="wordly-window mt-5 overflow-hidden">
          <div className="border-b border-[#263042]/15 bg-[#A5BDD6] p-6 text-[#263042] dark:border-white/10 dark:bg-[#111927] dark:text-[#ECE9E2]">
            <div className="flex items-center gap-3.5">
              <BrandLogo size={44} />
              <div>
                <h1 className="text-xl font-extrabold uppercase tracking-wide dark:font-editorial dark:text-2xl">
                  Create a Study Squad
                </h1>
                <p className="text-xs font-medium text-[#263042]/80 dark:text-[#98A4B7]">
                  you will receive a unique invite code to share with teammates
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 bg-white p-7 dark:bg-[#0C1018]"
          >
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Squad Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="OS Finals Prep — Team Alpha"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Operating Systems"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Focus on Deadlocks, Virtual Memory, CPU Scheduling, and File Systems."
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Examination Date (Optional)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#263042] transition focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#101622] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-[#263042] bg-[#263042] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-60 dark:border-[#99C2EC] dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
            >
              <span>
                {submitting ? "Creating squad..." : "Create Study Squad"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
