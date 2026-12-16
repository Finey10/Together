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
    <div className="min-h-screen bg-transparent">
      <TopNav />
      <div className="mx-auto max-w-xl px-4 py-10">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD0C0] bg-[#FFFBF6]/85 px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#2C1E15] transition hover:bg-[#F4B37D]/30 dark:border-[#F4B37D]/25 dark:bg-[#241912]/85 dark:text-[#F7EDE2] dark:hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="wordly-window mt-5 overflow-hidden">
          <div className="border-b border-[#DFD0C0] bg-gradient-to-r from-[#F4B37D]/45 to-[#7A7FB8]/25 p-6 text-[#2C1E15] dark:border-[#F4B37D]/20 dark:from-[#342317] dark:to-[#22243E] dark:text-[#F7EDE2]">
            <div className="flex items-center gap-3.5">
              <BrandLogo size={44} />
              <div>
                <h1 className="text-xl font-extrabold uppercase tracking-wide dark:font-editorial dark:text-2xl">
                  Create a Study Squad
                </h1>
                <p className="text-xs font-medium text-[#786252] dark:text-[#C2AE9D]">
                  you will receive a unique invite code to share with teammates
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-7">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Squad Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="OS Finals Prep — Team Alpha"
                className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Operating Systems"
                className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Focus on Deadlocks, Virtual Memory, CPU Scheduling, and File Systems."
                className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Examination Date (Optional)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-4 py-2.5 text-sm text-[#2C1E15] transition focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-[#2C1E15] bg-[#2C1E15] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-60 dark:border-[#F4B37D] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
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
