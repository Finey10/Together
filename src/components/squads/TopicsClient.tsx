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

  // Syllabus extraction state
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
            <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-base font-bold text-[#102A42]">
              Syllabus Extraction (PDF or Text)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#163B57]">
            Upload a text-based syllabus PDF or paste unit outlines. You can review and edit extracted topics before saving.
          </p>

          <form onSubmit={handleExtractSyllabus} className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#6D4AFF]/40 bg-[#F7F7FC] px-3.5 py-2.5 text-xs font-medium text-[#163B57] hover:bg-white">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#6D4AFF]" />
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
                  className="text-rose-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </label>

            <textarea
              rows={4}
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              placeholder={"Module 1: Process Management\n- CPU Scheduling\nModule 2: Deadlocks\n- Coffman Conditions\n- Banker's Algorithm"}
              className="w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-xs text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={extracting || (!syllabusFile && syllabusText.trim().length < 10)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {extracting ? "Extracting topics..." : "Extract Topics for Review"}
            </button>
          </form>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#299A78]" />
            <h2 className="text-base font-bold text-[#102A42]">
              Add Topic Manually
            </h2>
          </div>
          <form onSubmit={handleAddTopic} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#163B57]">
                Topic Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Deadlocks & Banker's Algorithm"
                className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#163B57]">
                Parent Chapter (Optional)
              </label>
              <select
                value={parentTopicId}
                onChange={(e) => setParentTopicId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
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
              <label className="block text-xs font-semibold text-[#163B57]">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Necessary conditions, resource allocation graphs, safe states"
                className="mt-1 w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-sm text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={adding || !title.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102A42] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163B57] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? "Adding..." : "Add Topic"}
            </button>
          </form>
        </div>
      </div>

      {draftTopics.length > 0 && (
        <div className="card-surface border-[#6D4AFF]/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#102A42]">
                Review & Edit Extracted Topics ({draftTopics.length})
              </h3>
              <p className="text-xs text-[#163B57]">
                Edit titles or remove items before committing them to your squad syllabus.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDraftTopics([])}
                className="rounded-xl border border-[#E8EEF2] px-3.5 py-2 text-xs font-semibold text-[#163B57] hover:bg-slate-50"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveDrafts}
                disabled={savingDrafts}
                className="rounded-xl bg-[#299A78] px-4 py-2 text-xs font-semibold text-white hover:bg-[#238365] disabled:opacity-50"
              >
                {savingDrafts ? "Saving..." : "Approve & Save Topics"}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {draftTopics.map((draft, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3.5"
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
                    className="flex-1 rounded-lg border border-[#E8EEF2] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#102A42]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTopics((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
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
                          className="flex-1 rounded-lg border border-[#E8EEF2] bg-white px-2.5 py-1 text-xs text-[#163B57]"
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
                          className="text-xs text-rose-600 hover:underline"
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-base font-bold text-[#102A42]">
              Squad Syllabus Tree ({topics.length})
            </h2>
          </div>
        </div>

        {topics.length === 0 ? (
          <p className="mt-4 text-sm text-[#163B57]">
            No topics added yet. Extract a syllabus above or add topics manually.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {topLevelTopics.map((topic) => {
              const subtopics = childrenByParent.get(topic.id) ?? [];
              return (
                <div
                  key={topic.id}
                  className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePrepared(topic)}
                        title="Toggle prepared status"
                        className="text-[#299A78] hover:opacity-80"
                      >
                        {topic.is_prepared ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-400" />
                        )}
                      </button>
                      <div>
                        <p className="text-sm font-bold text-[#102A42]">
                          {topic.title}
                        </p>
                        {topic.description && (
                          <p className="text-xs text-[#163B57]">
                            {topic.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500">
                        {topic.is_prepared ? "Prepared" : "Unprepared"}
                      </span>
                      <TopicStatusBadge status={topic.status} />
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete topic"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {subtopics.length > 0 && (
                    <div className="mt-2.5 ml-7 space-y-2 border-l-2 border-[#E8EEF2] pl-3">
                      {subtopics.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-[#E8EEF2]"
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTogglePrepared(sub)}
                              className="text-[#299A78]"
                            >
                              {sub.is_prepared ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <Circle className="h-4 w-4 text-slate-400" />
                              )}
                            </button>
                            <span className="text-xs font-semibold text-[#102A42]">
                              {sub.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <TopicStatusBadge status={sub.status} />
                            <button
                              type="button"
                              onClick={() => handleDeleteTopic(sub.id)}
                              className="text-slate-400 hover:text-rose-600"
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
