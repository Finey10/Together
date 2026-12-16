"use client";

import { useState } from "react";
import {
  FileText,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface DocumentItem {
  id: string;
  file_name: string;
  file_size: number;
  page_count: number;
  processing_status: "pending" | "processing" | "processed" | "failed";
  error_message: string | null;
  topic_id: string | null;
  created_at: string;
  uploaderName: string;
}

export function MaterialsClient({
  squadId,
  initialDocuments,
  topics,
}: {
  squadId: string;
  initialDocuments: DocumentItem[];
  topics: Array<{ id: string; title: string }>;
}) {
  const { pushToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>(initialDocuments);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [topicId, setTopicId] = useState("");
  const [uploading, setUploading] = useState(false);

  const topicMap = new Map(topics.map((t) => [t.id, t.title]));

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      pushToast("Only text-based PDF files are supported.", "error");
      return;
    }

    if (selectedFile.size > 15 * 1024 * 1024) {
      pushToast("Maximum PDF file size is 15 MB.", "error");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (topicId) formData.append("topicId", topicId);

      const res = await fetch(`/api/squads/${squadId}/documents`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error ?? "Upload/processing failed", "error");
        if (data.document) {
          setDocuments((prev) => [
            { ...data.document, uploaderName: "You" },
            ...prev,
          ]);
        }
        return;
      }

      setDocuments((prev) => [
        {
          ...data.document,
          uploaderName: data.document?.uploader_name ?? "You",
        },
        ...prev,
      ]);
      setSelectedFile(null);
      setTopicId("");
      pushToast(
        `Indexed "${data.document.file_name}" (${data.processing.pageCount} pages, ${data.processing.chunkCount} chunks)!`,
        "success"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (docId: string) => {
    const res = await fetch(
      `/api/squads/${squadId}/documents/${docId}/download`
    );
    const data = await res.json();
    if (!res.ok || !data.url) {
      pushToast(data.error ?? "Could not authorize download", "error");
      return;
    }
    window.open(data.url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <span className="pill-steel inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
          <Upload className="h-3.5 w-3.5" />
          UPLOAD STUDY MATERIAL (TEXT-BASED PDF)
        </span>
        <p className="mt-2.5 text-xs leading-relaxed text-[#5F6D80] dark:text-[#98A4B7]">
          Files are stored in a private squad bucket, extracted page-by-page,
          and indexed for Bloom RAG citations. Scanned/image-only PDFs are
          rejected cleanly.
        </p>

        <form
          onSubmit={handleUpload}
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px_auto]"
        >
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#263042] file:mr-3 file:rounded-full file:border file:border-[#8DA8C4] file:bg-[#A5BDD6] file:px-3 file:py-1 file:text-[11px] file:font-bold file:text-[#263042] dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:file:border-[#99C2EC] dark:file:bg-[#99C2EC] dark:file:text-[#080B10]"
          />

          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#263042] focus:border-[#263042] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#0B0F17] dark:text-[#ECE9E2] dark:focus:border-[#99C2EC]"
          >
            <option value="">All / General Squad Topic</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#263042] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#1E2736] disabled:opacity-50 dark:bg-[#99C2EC] dark:text-[#080B10] dark:hover:bg-[#B2D3F4]"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Indexing...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5 text-[#A5BDD6] dark:text-[#080B10]" />{" "}
                Upload & Index
              </>
            )}
          </button>
        </form>
      </div>

      <div className="card-surface p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#263042] dark:text-base dark:text-[#ECE9E2]">
          SHARED STUDY LIBRARY ({documents.length})
        </h2>

        {documents.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#5F6D80] dark:text-[#98A4B7]">
            <FileText className="mx-auto h-8 w-8 text-[#A5BDD6] dark:text-[#99C2EC]" />
            <p className="mt-2">
              No study materials uploaded yet. Upload lecture slides or notes
              above.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 dark:border-white/15 dark:bg-[#0D131E] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8DA8C4] bg-[#A5BDD6] text-[#263042] dark:border-[#99C2EC]/40 dark:bg-[#162235] dark:text-[#99C2EC]">
                    <FileText className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#263042] dark:text-[#ECE9E2]">
                      {doc.file_name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5F6D80] dark:text-[#98A4B7]">
                      {(doc.file_size / 1024).toFixed(1)} KB •{" "}
                      {doc.page_count > 0
                        ? `${doc.page_count} pages`
                        : "Unindexed"}{" "}
                      • Uploaded by {doc.uploaderName}
                      {doc.topic_id && topicMap.get(doc.topic_id)
                        ? ` • Topic: ${topicMap.get(doc.topic_id)}`
                        : ""}
                    </p>
                    {doc.error_message && (
                      <p className="mt-1 text-xs font-semibold text-[#9B2C2C] dark:text-[#FCA5A5]">
                        {doc.error_message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {doc.processing_status === "processed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#0F2721] dark:text-[#76E7BE]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Processed
                    </span>
                  ) : doc.processing_status === "failed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#EAB8B8] bg-[#FBEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#9B2C2C] dark:border-[#F87171]/30 dark:bg-[#2A1419] dark:text-[#FCA5A5]">
                      <AlertTriangle className="h-3.5 w-3.5" /> Failed
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#E6CE93] bg-[#FBF3DF] px-2.5 py-0.5 text-[11px] font-bold text-[#8A5A14] dark:border-[#FBBF24]/30 dark:bg-[#271F10] dark:text-[#FCD34D]">
                      {doc.processing_status}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownload(doc.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-bold text-[#263042] transition hover:bg-[#A5BDD6]/35 dark:border-white/20 dark:bg-[#111826] dark:text-[#ECE9E2] dark:hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" /> Open PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
