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
import { collection, onSnapshot, query, where } from "firebase/firestore";
import {
  getFirebaseDb,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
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
    if (!isFirebaseClientConfigured()) return;
    try {
      const db = getFirebaseDb();
      const q = query(
        collection(db, "resolution_notes"),
        where("squad_id", "==", squadId)
      );
      const unsub = onSnapshot(
        q,
        () => {
          void refreshNotes();
        },
        () => {
          // Graceful fallback if Firestore client auth isn't active
        }
      );
      return () => unsub();
    } catch {
      return undefined;
    }
  }, [squadId, refreshNotes]);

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
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#6D4AFF]" />
          <h2 className="text-base font-bold text-[#102A42]">
            Draft Collaborative Resolution Note
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#163B57]">
          Capture the squad’s clarified explanation after FaultLine discussion. Notes support editing, version history, and peer approval.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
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
              className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42]"
            />
          </div>

          <textarea
            required
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write the clear, source-backed explanation your squad agreed upon..."
            className="w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-sm text-[#102A42]"
          />

          <button
            type="submit"
            disabled={creating || topics.length === 0}
            className="rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
          >
            {creating ? "Saving..." : "Save Draft Note"}
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-5 w-5 text-[#299A78]" />
          <h2 className="text-base font-bold text-[#102A42]">
            Squad Resolution Knowledge Base ({notes.length})
          </h2>
        </div>

        {notes.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-[#163B57]">
            No resolution notes yet. Draft one above or ask Bloom to propose one after revealing a FaultLine round.
          </div>
        ) : (
          notes.map((note) => {
            const isEditing = editingNoteId === note.id;
            const noteVersions = versions.filter((v) => v.note_id === note.id);

            return (
              <div key={note.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EEF2] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#6D4AFF]/10 px-2 py-0.5 text-[11px] font-semibold text-[#6D4AFF]">
                        {note.topic?.title ?? "Topic"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          note.approval_status === "approved"
                            ? "bg-[#76E7BE]/35 text-[#102A42]"
                            : note.approval_status === "rejected"
                            ? "bg-rose-50 text-rose-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {note.approval_status}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        v{note.version} • By{" "}
                        {note.author?.display_name ?? "Squad Member"}
                        {note.approver?.display_name
                          ? ` • Approved by ${note.approver.display_name}`
                          : ""}
                      </span>
                    </div>
                    {!isEditing && (
                      <h3 className="mt-1.5 text-base font-bold text-[#102A42]">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8EEF2] px-2.5 py-1 text-xs font-semibold text-[#163B57] hover:bg-[#F7F7FC]"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8EEF2] px-2.5 py-1 text-xs font-semibold text-[#163B57] hover:bg-[#F7F7FC]"
                    >
                      <History className="h-3.5 w-3.5" /> History (
                      {noteVersions.length})
                    </button>
                    {note.approval_status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => handleApproval(note.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#299A78] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#238365]"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {note.approval_status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleApproval(note.id, "rejected")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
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
                      className="w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-sm font-bold"
                    />
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(note.id)}
                        className="rounded-xl bg-[#6D4AFF] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Save New Version
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="rounded-xl border border-[#E8EEF2] px-4 py-1.5 text-xs font-semibold text-[#163B57]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#102A42]">
                    {note.content}
                  </p>
                )}

                {Array.isArray(note.source_references) &&
                  note.source_references.length > 0 && (
                    <div className="mt-4 space-y-1.5 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#163B57]">
                        <BookOpen className="h-3.5 w-3.5 text-[#6D4AFF]" />{" "}
                        Cited Study Sources
                      </p>
                      {note.source_references.map((src, idx) => (
                        <p key={idx} className="text-xs text-[#163B57]">
                          <strong>
                            {src.fileName} (Page {src.pageNumber}):
                          </strong>{" "}
                          {src.excerpt}
                        </p>
                      ))}
                    </div>
                  )}

                {historyNoteId === note.id && noteVersions.length > 0 && (
                  <div className="mt-4 space-y-2 rounded-xl border border-[#E8EEF2] bg-slate-50 p-3">
                    <p className="text-xs font-bold text-[#102A42]">
                      Version History
                    </p>
                    {noteVersions.map((ver) => (
                      <div
                        key={ver.id}
                        className="rounded-lg border border-[#E8EEF2] bg-white p-2.5 text-xs"
                      >
                        <p className="font-semibold text-[#6D4AFF]">
                          Version {ver.version} • Edited by{" "}
                          {ver.editor?.display_name ?? "Member"} •{" "}
                          {new Date(ver.created_at).toLocaleString()}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[#163B57]">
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
