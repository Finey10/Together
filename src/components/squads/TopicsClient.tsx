"use client";

import { useState } from "react";
import {
  BookOpen,
  Plus,
  Sparkles,
  Trash2,
  CheckCircle2,
  Circle,
  Upload,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { TopicStatusBadge } from "@/components/ui/StatusBadges";
import type { TopicStatus } from "@/types/domain";

interface TopicRow {
  id: string;
  title: string;
  description: string;
  parent_topic_id: string | null;
  status: TopicStatus;
  is_prepared: boolean;
}

interface DraftTopic {
  title: string;
  description: string;
  subtopics: Array<{ title: string; description: string }>;
}

export function TopicsClient({
  squadId,
  initialTopics,
}: {
  squadId: string;
  initialTopics: TopicRow[];
}) {
  const { pushToast } = useToast();
  const [topics, setTopics] = useState<TopicRow[]>(initialTopics);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [parentTopicId, setParentTopicId] = useState("");
  const [adding, setAdding] = useState(false);

  const [syllabusText, setSyllabusText] = useState("");
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [draftTopics, setDraftTopics] = useState<DraftTopic[]>([]);
  const [savingDrafts, setSavingDrafts] = useState(false);

  const reloadTopics = async () => {
    const res = await fetch(`/api/squads/${squadId}/topics`);
    if (res.ok) {
      const data = await res.json();
      setTopics(data.topics ?? []);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/topics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          parentTopicId: parentTopicId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Failed to add topic", "error");
        return;
      }
      setTopics((prev) => [...prev, data.topic]);
      setTitle("");
      setDescription("");
      setParentTopicId("");
      pushToast("Topic added", "success");
    } finally {
      setAdding(false);
    }
  };

  const handleExtractSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtracting(true);
    try {
      let res: Response;
      if (syllabusFile) {
        const form = new FormData();
        form.append("file", syllabusFile);
        res = await fetch(`/api/squads/${squadId}/topics/extract`, {
          method: "POST",
          body: form,
        });
      } else {
        res = await fetch(`/api/squads/${squadId}/topics/extract`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: syllabusText }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Extraction failed", "error");
        return;
      }
      setDraftTopics(data.topics ?? []);
      pushToast(
        `Extracted ${data.topics?.length ?? 0} topics (${data.method}). Review & edit before saving.`,
        "success"
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveDrafts = async () => {
    if (draftTopics.length === 0) return;
    setSavingDrafts(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/topics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics: draftTopics }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Could not save topics", "error");
        return;
      }
      setDraftTopics([]);
      setSyllabusText("");
      setSyllabusFile(null);
      await reloadTopics();
      pushToast("Syllabus topics saved to workspace!", "success");
    } finally {
      setSavingDrafts(false);
    }
  };

  const handleTogglePrepared = async (topic: TopicRow) => {
    const res = await fetch(`/api/squads/${squadId}/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrepared: !topic.is_prepared }),
    });
    if (res.ok) {
      const data = await res.json();
      setTopics((prev) =>
        prev.map((t) => (t.id === topic.id ? data.topic : t))
      );
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    const res = await fetch(`/api/squads/${squadId}/topics/${topicId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTopics((prev) => prev.filter((t) => t.id !== topicId));
      pushToast("Topic removed", "info");
    }
  };

  const topLevelTopics = topics.filter((t) => !t.parent_topic_id);
  const childrenByParent = new Map<string, TopicRow[]>();
  topics.forEach((t) => {
    if (t.parent_topic_id) {
      const list = childrenByParent.get(t.parent_topic_id) ?? [];
      list.push(t);
      childrenByParent.set(t.parent_topic_id, list);
    }
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <div className="flex items-center gap-2">
            <span className="pill-steel px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="mr-1 inline h-3 w-3" />
              SYLLABUS ENHANCEMENT
            </span>
                        <span className="pill-steel px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="mr-1 inline h-3 w-3" />
              SYLLABUS ENHANCEMENT
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
            Upload a PDF (text-based or scanned), a syllabus image
            (PNG/JPG/WEBP), or paste unit outlines. You can review and edit
            extracted topics before saving.
          </p>

          <form onSubmit={handleExtractSyllabus} className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#D49664] bg-[#F4B37D]/20 px-4 py-2.5 text-xs font-bold text-[#2C1E15] transition hover:bg-[#F4B37D]/35 dark:border-[#F4B37D]/45 dark:bg-[#2E2016] dark:text-[#F7EDE2] dark:hover:bg-[#3A281B]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 dark:text-[#F4B37D]" />
                {syllabusFile
                  ? syllabusFile.name
                  : "Optional: Select syllabus PDF or image (PNG/JPG/WEBP)"}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
              />
              {syllabusFile && (
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.preventDefault();
                    setSyllabusFile(null);
                  }}
                  className="text-[#9B2C2C] hover:underline dark:text-[#FCA5A5]"
                >
                  Clear
                </button>
              )}
            </label>

            <textarea
              rows={4}
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              placeholder={
                "Module 1: Process Management\n- CPU Scheduling\nModule 2: Deadlocks\n- Coffman Conditions\n- Banker's Algorithm"
              }
              className="w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-3 text-xs text-[#2C1E15] focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
            />

            <button
              type="submit"
              disabled={
                extracting || (!syllabusFile && syllabusText.trim().length < 10)
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />
              {extracting
                ? "Extracting topics..."
                : "Extract Topics for Review"}
            </button>
          </form>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center gap-2">
            <span className="pill-steel px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
              <Plus className="mr-1 inline h-3 w-3" />
              ADD TOPIC MANUALLY
            </span>
          </div>
          <form onSubmit={handleAddTopic} className="mt-4 space-y-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Topic Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Deadlocks & Banker's Algorithm"
                className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3.5 py-2 text-sm text-[#2C1E15] focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Parent Chapter (Optional)
              </label>
              <select
                value={parentTopicId}
                onChange={(e) => setParentTopicId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3.5 py-2 text-sm text-[#2C1E15] focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              >
                <option value="">Top-level chapter / topic</option>
                {topLevelTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#786252] dark:text-[#C2AE9D]">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Necessary conditions, resource allocation graphs, safe states"
                className="mt-1 w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3.5 py-2 text-sm text-[#2C1E15] focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
              />
            </div>

            <button
              type="submit"
              disabled={adding || !title.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
            >
              <Plus className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />
              {adding ? "Adding..." : "Add Topic"}
            </button>
          </form>
        </div>
      </div>

      {draftTopics.length > 0 && (
        <div className="card-steel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-[#F7EDE2]">
                Review & Edit Extracted Topics ({draftTopics.length})
              </h3>
              <p className="text-xs text-[#2C1E15]/80 dark:text-[#C2AE9D]">
                Edit titles or remove items before committing them to your squad
                syllabus.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDraftTopics([])}
                className="rounded-full border border-[#2C1E15] bg-[#FFFBF6] px-4 py-2 text-xs font-bold text-[#2C1E15] hover:bg-white dark:border-[#F4B37D]/30 dark:bg-[#19120D] dark:text-[#F7EDE2]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveDrafts}
                disabled={savingDrafts}
                className="rounded-full bg-[#2C1E15] px-5 py-2 text-xs font-extrabold uppercase text-[#FAF4EC] hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C]"
              >
                {savingDrafts ? "Saving..." : "Approve & Save Topics"}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {draftTopics.map((draft, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-3.5 dark:border-[#F4B37D]/25 dark:bg-[#19120D]"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => {
                      const next = [...draftTopics];
                      next[idx] = { ...draft, title: e.target.value };
                      setDraftTopics(next);
                    }}
                    className="flex-1 rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1.5 text-sm font-bold text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTopics((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1.5 text-[#9B2C2C] hover:bg-[#FBEAEA] dark:text-[#FCA5A5] dark:hover:bg-[#361A18]"
                    aria-label="Remove extracted topic"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {draft.subtopics.length > 0 && (
                  <div className="mt-2 ml-4 space-y-1.5">
                    {draft.subtopics.map((sub, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={sub.title}
                          onChange={(e) => {
                            const next = [...draftTopics];
                            const subs = [...draft.subtopics];
                            subs[sIdx] = { ...sub, title: e.target.value };
                            next[idx] = { ...draft, subtopics: subs };
                            setDraftTopics(next);
                          }}
                          className="flex-1 rounded-lg border border-[#DFD0C0] bg-[#FAF4EC] px-2.5 py-1 text-xs text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...draftTopics];
                            next[idx] = {
                              ...draft,
                              subtopics: draft.subtopics.filter(
                                (_, i) => i !== sIdx
                              ),
                            };
                            setDraftTopics(next);
                          }}
                          className="text-xs font-bold text-[#9B2C2C] hover:underline dark:text-[#FCA5A5]"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card-surface p-5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#C97F49] dark:text-[#F4B37D]" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
            SQUAD SYLLABUS TREE ({topics.length})
          </h2>
        </div>

        {topics.length === 0 ? (
          <p className="mt-4 text-xs text-[#786252] dark:text-[#C2AE9D]">
            No topics added yet. Extract a syllabus above or add topics
            manually.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {topLevelTopics.map((topic) => {
              const subtopics = childrenByParent.get(topic.id) ?? [];
              return (
                <div
                  key={topic.id}
                  className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-3.5 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePrepared(topic)}
                        title="Toggle prepared status"
                        className="text-[#2C1E15] hover:opacity-75 dark:text-[#F7EDE2]"
                      >
                        {topic.is_prepared ? (
                          <CheckCircle2 className="h-5 w-5 text-[#1F5E4B] dark:text-[#76E7BE]" />
                        ) : (
                          <Circle className="h-5 w-5 text-[#A18A77]" />
                        )}
                      </button>
                      <div>
                        <p className="text-sm font-extrabold uppercase tracking-tight text-[#2C1E15] dark:text-[#F7EDE2]">
                          {topic.title}
                        </p>
                        {topic.description && (
                          <p className="text-xs text-[#786252] dark:text-[#C2AE9D]">
                            {topic.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FFFBF6] px-2.5 py-0.5 text-[11px] font-bold text-[#786252] dark:bg-white/10 dark:text-[#C2AE9D]">
                        {topic.is_prepared ? "Prepared" : "Unprepared"}
                      </span>
                      <TopicStatusBadge status={topic.status} />
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic.id)}
                        className="rounded-lg p-1.5 text-[#A18A77] hover:bg-[#FBEAEA] hover:text-[#9B2C2C] dark:hover:bg-[#361A18] dark:hover:text-[#FCA5A5]"
                        aria-label="Delete topic"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {subtopics.length > 0 && (
                    <div className="mt-2.5 ml-7 space-y-2 border-l-2 border-[#F4B37D] pl-3 dark:border-[#F4B37D]/45">
                      {subtopics.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] px-3 py-2 dark:border-[#F4B37D]/15 dark:bg-[#241912]"
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTogglePrepared(sub)}
                              className="text-[#1F5E4B] dark:text-[#76E7BE]"
                            >
                              {sub.is_prepared ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <Circle className="h-4 w-4 text-[#A18A77]" />
                              )}
                            </button>
                            <span className="text-xs font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                              {sub.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <TopicStatusBadge status={sub.status} />
                            <button
                              type="button"
                              onClick={() => handleDeleteTopic(sub.id)}
                              className="text-[#A18A77] hover:text-[#9B2C2C] dark:hover:text-[#FCA5A5]"
                              aria-label="Delete subtopic"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
