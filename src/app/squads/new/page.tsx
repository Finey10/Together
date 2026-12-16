"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Users } from "lucide-react";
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
    <div className="min-h-screen bg-[#F7F7FC]">
      <TopNav />
      <div className="mx-auto max-w-xl px-4 py-10">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163B57] hover:text-[#102A42]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="card-surface mt-4 p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D4AFF]/10 text-[#6D4AFF]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#102A42]">
                Create a Study Squad
              </h1>
              <p className="text-xs text-[#163B57]">
                You will receive a unique invite code to share with teammates.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#163B57]">
                Squad Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="OS Finals Prep — Team Alpha"
                className="mt-1.5 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#163B57]">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Operating Systems"
                className="mt-1.5 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#163B57]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Focus on Deadlocks, Virtual Memory, CPU Scheduling, and File Systems."
                className="mt-1.5 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#163B57]">
                Examination Date (Optional)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3.5 py-2.5 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#6D4AFF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-60"
            >
              {submitting ? "Creating squad..." : "Create Study Squad"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
