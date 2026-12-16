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
        { ...data.document, uploaderName: "You" },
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
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-[#6D4AFF]" />
          <h2 className="text-base font-bold text-[#102A42]">
            Upload Study Material (Text-Based PDF)
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#163B57]">
          Files are stored in a private squad bucket, extracted page-by-page, and indexed for Bloom RAG citations. Scanned/image-only PDFs are rejected cleanly.
        </p>

        <form
          onSubmit={handleUpload}
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px_auto]"
        >
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42] file:mr-3 file:rounded-lg file:border-0 file:bg-[#6D4AFF]/10 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#6D4AFF]"
          />

          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] px-3 py-2 text-xs text-[#102A42] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B38E8] disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Indexing...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" /> Upload & Index
              </>
            )}
          </button>
        </form>
      </div>

      <div className="card-surface p-5">
        <h2 className="text-base font-bold text-[#102A42]">
          Shared Study Library ({documents.length})
        </h2>

        {documents.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#163B57]">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2">
              No study materials uploaded yet. Upload lecture slides or notes above.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E8EEF2] bg-[#F7F7FC] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#6D4AFF]" />
                  <div>
                    <p className="text-sm font-bold text-[#102A42]">
                      {doc.file_name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#163B57]">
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
                      <p className="mt-1 text-xs font-medium text-rose-700">
                        {doc.error_message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {doc.processing_status === "processed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#76E7BE]/30 px-2.5 py-0.5 text-xs font-semibold text-[#102A42]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#299A78]" />{" "}
                      Processed
                    </span>
                  ) : doc.processing_status === "failed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 border border-rose-200">
                      <AlertTriangle className="h-3.5 w-3.5" /> Failed
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {doc.processing_status}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownload(doc.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EEF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#102A42] hover:bg-slate-50"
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
