"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileCheck2,
  Plus,
  Check,
  X,
  Edit3,
  History,
  BookOpen,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { SourceReference } from "@/types/domain";

interface NoteRow {
  id: string;
  topic_id: string;
  title: string;
  content: string;
  source_references: SourceReference[];
  version: number;
  approval_status: "pending" | "approved" | "rejected";
  created_at: string;
  updated_at: string;
  topic?: { title: string } | null;
  author?: { display_name: string } | null;
  approver?: { display_name: string } | null;
}

interface NoteVersionRow {
  id: string;
  note_id: string;
  version: number;
  content: string;
  created_at: string;
  editor?: { display_name: string } | null;
}

export function NotesClient({
  squadId,
  topics,
  initialNotes,
  initialVersions,
}: {
  squadId: string;
  topics: Array<{ id: string; title: string }>;
  initialNotes: NoteRow[];
  initialVersions: NoteVersionRow[];
}) {
  const { pushToast } = useToast();
  const [notes, setNotes] = useState<NoteRow[]>(initialNotes);
  const [versions, setVersions] = useState<NoteVersionRow[]>(initialVersions);

  const [topicId, setTopicId] = useState(topics[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [historyNoteId, setHistoryNoteId] = useState<string | null>(null);

  const refreshNotes = useCallback(async () => {
    const res = await fetch(`/api/squads/${squadId}/notes`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setNotes(data.notes ?? []);
      setVersions(data.versions ?? []);
    }
  }, [squadId]);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshNotes();
    }, 6000);
    return () => clearInterval(interval);
  }, [refreshNotes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicId) {
      pushToast("Add a topic first.", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(`/api/squads/${squadId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId,
          title,
          content,
          sourceReferences: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Failed to create note", "error");
        return;
      }
      setTitle("");
      setContent("");
      await refreshNotes();
      pushToast("Resolution note drafted!", "success");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (noteId: string) => {
    const res = await fetch(`/api/squads/${squadId}/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        content: editContent,
      }),
    });
    if (!res.ok) {
      const err = await res.json();
      pushToast(err.error ?? "Failed to update note", "error");
      return;
    }
    setEditingNoteId(null);
    await refreshNotes();
    pushToast("Saved new note version!", "success");
  };

  const handleApproval = async (
    noteId: string,
    approvalStatus: "approved" | "rejected"
  ) => {
    const res = await fetch(`/api/squads/${squadId}/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvalStatus }),
    });
    if (!res.ok) {
      const err = await res.json();
      pushToast(err.error ?? "Update failed", "error");
      return;
    }
    await refreshNotes();
    pushToast(
      approvalStatus === "approved"
        ? "Resolution note approved for squad knowledge base!"
        : "Resolution note rejected.",
      approvalStatus === "approved" ? "success" : "info"
    );
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
          <Plus className="h-3.5 w-3.5" />
          DRAFT COLLABORATIVE RESOLUTION NOTE
        </span>
        <p className="mt-2.5 text-xs text-[#786252] dark:text-[#C2AE9D]">
          Capture the squad’s clarified explanation after FaultLine discussion.
          Notes support editing, version history, and peer approval.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
            >
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title (e.g., Why Circular Wait vs Hold & Wait differ)"
              className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] placeholder:text-[#A18A77] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
            />
          </div>

          <textarea
            required
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write the clear, source-backed explanation your squad agreed upon..."
            className="w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-3 text-sm text-[#2C1E15] placeholder:text-[#A18A77] focus:border-[#C97F49] focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
          />

          <button
            type="submit"
            disabled={creating || topics.length === 0}
            className="rounded-full bg-[#2C1E15] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
          >
            {creating ? "Saving..." : "Save Draft Note"}
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4.5 w-4.5 text-[#2C1E15] dark:text-[#F4B37D]" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
            SQUAD RESOLUTION KNOWLEDGE BASE ({notes.length})
          </h2>
        </div>

        {notes.length === 0 ? (
          <div className="card-surface p-8 text-center text-xs text-[#786252] dark:text-[#C2AE9D]">
            No resolution notes yet. Draft one above or ask Bloom to propose one
            after revealing a FaultLine round.
          </div>
        ) : (
          notes.map((note) => {
            const isEditing = editingNoteId === note.id;
            const noteVersions = versions.filter((v) => v.note_id === note.id);

            return (
              <div key={note.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFD0C0] pb-3 dark:border-[#F4B37D]/15">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pill-steel px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                        {note.topic?.title ?? "Topic"}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          note.approval_status === "approved"
                            ? "border-[#9FD0BF] bg-[#E3F1EC] text-[#1F5E4B] dark:border-[#76E7BE]/35 dark:bg-[#172C24] dark:text-[#76E7BE]"
                            : note.approval_status === "rejected"
                            ? "border-[#EAB8B8] bg-[#FBEAEA] text-[#9B2C2C] dark:border-[#F87171]/35 dark:bg-[#361A18] dark:text-[#FCA5A5]"
                            : "border-[#E8BF90] bg-[#FDF0DF] text-[#8E5322] dark:border-[#F4B37D]/40 dark:bg-[#382616] dark:text-[#F4B37D]"
                        }`}
                      >
                        {note.approval_status}
                      </span>
                      <span className="text-[11px] text-[#786252] dark:text-[#C2AE9D]">
                        v{note.version} • By{" "}
                        {note.author?.display_name ?? "Squad Member"}
                        {note.approver?.display_name
                          ? ` • Approved by ${note.approver.display_name}`
                          : ""}
                      </span>
                    </div>
                    {!isEditing && (
                      <h3 className="mt-2 text-base font-extrabold uppercase text-[#2C1E15] dark:text-[#F7EDE2]">
                        {note.title}
                      </h3>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(note.id);
                        setEditTitle(note.title);
                        setEditContent(note.content);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1 text-xs font-bold text-[#2C1E15] hover:bg-[#FFFBF6] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-[#342317]"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryNoteId(
                          historyNoteId === note.id ? null : note.id
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-1 text-xs font-bold text-[#2C1E15] hover:bg-[#FFFBF6] dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-[#342317]"
                    >
                      <History className="h-3.5 w-3.5" /> History (
                      {noteVersions.length})
                    </button>
                    {note.approval_status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => handleApproval(note.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2C1E15] px-3 py-1 text-xs font-bold text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {note.approval_status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleApproval(note.id, "rejected")}
                        className="inline-flex items-center gap-1 rounded-full border border-[#EAB8B8] bg-[#FBEAEA] px-3 py-1 text-xs font-bold text-[#9B2C2C] hover:bg-[#F5D6D6] dark:border-[#F87171]/35 dark:bg-[#361A18] dark:text-[#FCA5A5]"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-4 space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-sm font-bold text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
                    />
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-3 text-sm text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(note.id)}
                        className="rounded-full bg-[#2C1E15] px-4 py-1.5 text-xs font-bold text-[#FAF4EC] hover:bg-[#1B120C] dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
                      >
                        Save New Version
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="rounded-full border border-[#DFD0C0] px-4 py-1.5 text-xs font-bold text-[#786252] dark:border-[#F4B37D]/25 dark:text-[#C2AE9D]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#2C1E15] dark:text-[#F7EDE2]">
                    {note.content}
                  </p>
                )}

                {Array.isArray(note.source_references) &&
                  note.source_references.length > 0 && (
                    <div className="mt-4 space-y-1.5 rounded-xl border border-[#D49664] bg-[#F4B37D]/20 p-3 dark:border-[#F4B37D]/35 dark:bg-[#2E2016]">
                      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-[#2C1E15] dark:text-[#F4B37D]">
                        <BookOpen className="h-3.5 w-3.5" /> Cited Study
                        Sources
                      </p>
                      {note.source_references.map((src, idx) => (
                        <p
                          key={idx}
                          className="text-xs text-[#2C1E15] dark:text-[#F7EDE2]"
                        >
                          <strong>
                            {src.fileName} (Page {src.pageNumber}):
                          </strong>{" "}
                          {src.excerpt}
                        </p>
                      ))}
                    </div>
                  )}

                {historyNoteId === note.id && noteVersions.length > 0 && (
                  <div className="mt-4 space-y-2 rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] p-3 dark:border-[#F4B37D]/20 dark:bg-[#19120D]">
                    <p className="text-xs font-extrabold uppercase text-[#2C1E15] dark:text-[#F7EDE2]">
                      Version History
                    </p>
                    {noteVersions.map((ver) => (
                      <div
                        key={ver.id}
                        className="rounded-xl border border-[#DFD0C0] bg-[#FFFBF6] p-2.5 text-xs dark:border-[#F4B37D]/15 dark:bg-[#241912]"
                      >
                        <p className="font-bold text-[#2C1E15] dark:text-[#F4B37D]">
                          Version {ver.version} • Edited by{" "}
                          {ver.editor?.display_name ?? "Member"} •{" "}
                          {new Date(ver.created_at).toLocaleString()}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[#786252] dark:text-[#C2AE9D]">
                          {ver.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
