import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";
import { processAndStorePdfDocument } from "@/services/documents/pdf-ingestion";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const snap = await db
      .collection("documents")
      .where("squad_id", "==", squadId)
      .get();

    const documents = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) =>
        String((b as { created_at?: string }).created_at ?? "").localeCompare(
          String((a as { created_at?: string }).created_at ?? "")
        )
      );

    return NextResponse.json({ documents });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const db = getAdminDb();
    const bucket = getAdminStorage().bucket();

    const formData = await request.formData();
    const file = formData.get("file");
    const topicIdRaw = formData.get("topicId");
    const topicId =
      typeof topicIdRaw === "string" && topicIdRaw.trim().length > 0
        ? topicIdRaw.trim()
        : null;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No PDF file provided." },
        { status: 400 }
      );
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Only text-based PDF files are supported in this release." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 15 MB." },
        { status: 400 }
      );
    }

    if (topicId) {
      const topicSnap = await db.collection("topics").doc(topicId).get();
      if (!topicSnap.exists || topicSnap.data()?.squad_id !== squadId) {
        return NextResponse.json(
          { error: "Selected topic does not belong to this squad." },
          { status: 400 }
        );
      }
    }

    const docId = randomUUID();
    const cleanName = sanitizeFileName(file.name);
    const storagePath = `study-materials/${squadId}/${docId}_${cleanName}`;
    const fileBuffer = new Uint8Array(await file.arrayBuffer());

    // Upload to private Firebase Storage bucket
    const storageFile = bucket.file(storagePath);
    await storageFile.save(Buffer.from(fileBuffer), {
      contentType: "application/pdf",
      resumable: false,
      metadata: {
        metadata: {
          squadId,
          uploadedBy: user.id,
        },
      },
    });

    const now = new Date().toISOString();
    const docRef = db.collection("documents").doc(docId);
    await docRef.set({
      id: docId,
      squad_id: squadId,
      topic_id: topicId,
      uploaded_by: user.id,
      uploader_name: user.displayName,
      file_name: file.name.slice(0, 160),
      file_size: file.size,
      mime_type: "application/pdf",
      storage_path: storagePath,
      page_count: 0,
      processing_status: "pending",
      error_message: null,
      created_at: now,
    });

    const processingResult = await processAndStorePdfDocument({
      documentId: docId,
      squadId,
      topicId,
      uploadedBy: user.id,
      fileName: file.name,
      fileBuffer,
    });

    const finalSnap = await docRef.get();
    const finalDoc = { id: finalSnap.id, ...finalSnap.data() };

    if (processingResult.status === "failed") {
      return NextResponse.json(
        {
          document: finalDoc,
          error: processingResult.error,
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        document: finalDoc,
        processing: processingResult,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
