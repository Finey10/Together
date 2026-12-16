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
              SYLLABUS EXTRACTION
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#5F6D80] dark:text-[#98A4B7]">
            Upload a text-based syllabus PDF or paste unit outlines. You can
            review and edit extracted topics before saving.
          </p>

          <form onSubmit={handleExtractSyllabus} className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#8DA8C4] bg-[#DCE7F3]/50 px-4 py-2.5 text-xs font-bold text-[#263042] transition hover:bg-[#DCE7F3] dark:border-[#99C2EC]/40 dark:bg-[#141E2E] dark:text-[#ECE9E2] dark:hover:bg-[#19263B]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 dark:text-[#99C2EC]" />
                {syllabusFile
                  ? syllabusFile.name
                  : "Optional: Select syllabus PDF"}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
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
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
            />

            <button
              type="submit"
              disabled={
                extracting || (!syllabusFile && syllabusText.trim().length < 10)
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#A5BDD6] dark:text-[#080B10]" />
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
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Topic Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Deadlocks & Banker's Algorithm"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Parent Chapter (Optional)
              </label>
              <select
                value={parentTopicId}
                onChange={(e) => setParentTopicId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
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
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6D80] dark:text-[#98A4B7]">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Necessary conditions, resource allocation graphs, safe states"
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
              />
            </div>

            <button
              type="submit"
              disabled={adding || !title.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[#263042] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
            >
              <Plus className="h-3.5 w-3.5 text-[#A5BDD6] dark:text-[#080B10]" />
              {adding ? "Adding..." : "Add Topic"}
            </button>
          </form>
        </div>
      </div>

      {draftTopics.length > 0 && (
        <div className="card-steel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#263042] dark:text-[#ECE9E2]">
                Review & Edit Extracted Topics ({draftTopics.length})
              </h3>
              <p className="text-xs text-[#263042]/80 dark:text-[#98A4B7]">
                Edit titles or remove items before committing them to your squad
                syllabus.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDraftTopics([])}
                className="rounded-full border border-[#263042] bg-white px-4 py-2 text-xs font-bold text-[#263042] hover:bg-[#F8FAFC] dark:border-white/20 dark:bg-[#0B0F17] dark:text-[#ECE9E2]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveDrafts}
                disabled={savingDrafts}
                className="rounded-full bg-[#263042] px-5 py-2 text-xs font-extrabold uppercase text-white hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10]"
              >
                {savingDrafts ? "Saving..." : "Approve & Save Topics"}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {draftTopics.map((draft, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 dark:border-white/15 dark:bg-[#0B0F17]"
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
                    className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm font-bold text-[#263042] dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTopics((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1.5 text-[#9B2C2C] hover:bg-[#FBEAEA] dark:text-[#FCA5A5] dark:hover:bg-[#2A1419]"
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
                          className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#263042] dark:border-white/15 dark:bg-[#111826] dark:text-[#ECE9E2]"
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
          <BookOpen className="h-4 w-4 text-[#263042] dark:text-[#99C2EC]" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
            SQUAD SYLLABUS TREE ({topics.length})
          </h2>
        </div>

        {topics.length === 0 ? (
          <p className="mt-4 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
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
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 dark:border-white/15 dark:bg-[#0D131E]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePrepared(topic)}
                        title="Toggle prepared status"
                        className="text-[#263042] hover:opacity-75 dark:text-[#ECE9E2]"
                      >
                        {topic.is_prepared ? (
                          <CheckCircle2 className="h-5 w-5 text-[#1F5E4B] dark:text-[#76E7BE]" />
                        ) : (
                          <Circle className="h-5 w-5 text-[#8B98AA]" />
                        )}
                      </button>
                      <div>
                        <p className="text-sm font-extrabold uppercase tracking-tight text-[#263042] dark:text-[#ECE9E2]">
                          {topic.title}
                        </p>
                        {topic.description && (
                          <p className="text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                            {topic.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#5F6D80] dark:bg-white/10 dark:text-[#98A4B7]">
                        {topic.is_prepared ? "Prepared" : "Unprepared"}
                      </span>
                      <TopicStatusBadge status={topic.status} />
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic.id)}
                        className="rounded-lg p-1.5 text-[#8B98AA] hover:bg-[#FBEAEA] hover:text-[#9B2C2C] dark:hover:bg-[#2A1419] dark:hover:text-[#FCA5A5]"
                        aria-label="Delete topic"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {subtopics.length > 0 && (
                    <div className="mt-2.5 ml-7 space-y-2 border-l-2 border-[#A5BDD6] pl-3 dark:border-[#99C2EC]/40">
                      {subtopics.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 dark:border-white/10 dark:bg-[#111826]"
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
                                <Circle className="h-4 w-4 text-[#8B98AA]" />
                              )}
                            </button>
                            <span className="text-xs font-bold text-[#263042] dark:text-[#ECE9E2]">
                              {sub.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <TopicStatusBadge status={sub.status} />
                            <button
                              type="button"
                              onClick={() => handleDeleteTopic(sub.id)}
                              className="text-[#8B98AA] hover:text-[#9B2C2C] dark:hover:text-[#FCA5A5]"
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
