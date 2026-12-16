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

    const lowerName = selectedFile.name.toLowerCase();
    const isPdfOrImage =
      selectedFile.type === "application/pdf" ||
      selectedFile.type === "image/png" ||
      selectedFile.type === "image/jpeg" ||
      selectedFile.type === "image/webp" ||
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".png") ||
      lowerName.endsWith(".jpg") ||
      lowerName.endsWith(".jpeg") ||
      lowerName.endsWith(".webp");

    if (!isPdfOrImage) {
      pushToast(
        "Only text-based PDFs and PNG/JPG/WEBP images are supported.",
        "error"
      );
      return;
    }

    if (selectedFile.size > 15 * 1024 * 1024) {
      pushToast("Maximum file size is 15 MB.", "error");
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
          UPLOAD STUDY MATERIAL (PDF OR IMAGE)
        </span>
        <p className="mt-2.5 text-xs leading-relaxed text-[#786252] dark:text-[#C2AE9D]">
          Files (text-based or scanned PDFs, or PNG/JPG/WEBP note photos) are
          stored privately for your squad, extracted, and indexed for Bloom RAG
          citations.
        </p>

        <form
          onSubmit={handleUpload}
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px_auto]"
        >
          <input
            type="file"
            accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] file:mr-3 file:rounded-full file:border file:border-[#D49664] file:bg-[#F4B37D] file:px-3 file:py-1 file:text-[11px] file:font-bold file:text-[#2C1E15] dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:file:border-[#F4B37D] dark:file:bg-[#F4B37D] dark:file:text-[#1B120C]"
          />

          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="rounded-xl border border-[#DFD0C0] bg-[#FAF4EC] px-3 py-2 text-xs text-[#2C1E15] focus:border-[#2C1E15] focus:bg-white focus:outline-none dark:border-[#F4B37D]/25 dark:bg-[#19120D] dark:text-[#F7EDE2] dark:focus:border-[#F4B37D]"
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
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2C1E15] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#FAF4EC] transition hover:bg-[#1B120C] disabled:opacity-50 dark:bg-[#F4B37D] dark:text-[#1B120C] dark:hover:bg-[#F7C395]"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Indexing...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5 text-[#F4B37D] dark:text-[#1B120C]" />{" "}
                Upload & Index
              </>
            )}
          </button>
        </form>
      </div>

      <div className="card-surface p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#2C1E15] dark:text-base dark:text-[#F7EDE2]">
          SHARED STUDY LIBRARY ({documents.length})
        </h2>

        {documents.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#786252] dark:text-[#C2AE9D]">
            <FileText className="mx-auto h-8 w-8 text-[#F4B37D]" />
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
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#DFD0C0] bg-[#FAF4EC]/80 p-4 dark:border-[#F4B37D]/20 dark:bg-[#19120D]/80 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D49664] bg-[#F4B37D] text-[#2C1E15]">
                    <FileText className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#2C1E15] dark:text-[#F7EDE2]">
                      {doc.file_name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#786252] dark:text-[#C2AE9D]">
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
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#9FD0BF] bg-[#E3F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5E4B] dark:border-[#76E7BE]/30 dark:bg-[#172C24] dark:text-[#76E7BE]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Processed
                    </span>
                  ) : doc.processing_status === "failed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#EAB8B8] bg-[#FBEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#9B2C2C] dark:border-[#F87171]/30 dark:bg-[#361A18] dark:text-[#FCA5A5]">
                      <AlertTriangle className="h-3.5 w-3.5" /> Failed
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#E8BF90] bg-[#FDF0DF] px-2.5 py-0.5 text-[11px] font-bold text-[#9A581B] dark:border-[#F4B37D]/35 dark:bg-[#382616] dark:text-[#F4B37D]">
                      {doc.processing_status}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownload(doc.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD0C0] bg-[#FFFBF6] px-3.5 py-1.5 text-xs font-bold text-[#2C1E15] transition hover:bg-[#F4B37D]/25 dark:border-[#F4B37D]/25 dark:bg-[#241912] dark:text-[#F7EDE2] dark:hover:bg-white/10"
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
