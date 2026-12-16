import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";
import { processAndStoreStudyDocument } from "@/services/documents/pdf-ingestion";
import { isSupportedStudyFile } from "@/services/documents/image-ingestion";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const BLOB_CHUNK_BYTES = 500 * 1024; // 500 KB raw -> ~667 KB base64 (< 1 MiB Firestore limit)

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

async function storeFileInFirestoreBlobs(params: {
  docId: string;
  squadId: string;
  fileBuffer: Uint8Array;
}): Promise<number> {
  const db = getAdminDb();
  const buf = Buffer.from(params.fileBuffer);
  let partIndex = 0;

  for (let offset = 0; offset < buf.length; offset += BLOB_CHUNK_BYTES) {
    const slice = buf.subarray(offset, offset + BLOB_CHUNK_BYTES);
    await db
      .collection("document_blobs")
      .doc(`${params.docId}_${partIndex}`)
      .set({
        document_id: params.docId,
        squad_id: params.squadId,
        part_index: partIndex,
        data_base64: slice.toString("base64"),
      });
    partIndex += 1;
  }

  return partIndex;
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

    const formData = await request.formData();
    const file = formData.get("file");
    const topicIdRaw = formData.get("topicId");
    const topicId =
      typeof topicIdRaw === "string" && topicIdRaw.trim().length > 0
        ? topicIdRaw.trim()
        : null;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided." },
        { status: 400 }
      );
    }

    const supported = isSupportedStudyFile(file.type, file.name);
    if (!supported) {
      return NextResponse.json(
        {
          error:
            "Only text-based PDFs and PNG/JPG/WEBP images are supported.",
        },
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

    let storageMode: "firebase_storage" | "firestore_blobs" = "firestore_blobs";
    let blobCount = 0;

    if (process.env.FIREBASE_STORAGE_BUCKET) {
      try {
        const bucket = getAdminStorage().bucket();
        const [bucketExists] = await bucket.exists();
        if (bucketExists) {
          const storageFile = bucket.file(storagePath);
          await storageFile.save(Buffer.from(fileBuffer), {
            contentType: supported.mimeType,
            resumable: false,
            metadata: {
              metadata: {
                squadId,
                uploadedBy: user.id,
              },
            },
          });
          storageMode = "firebase_storage";
        }
      } catch {
        // Fallback to Firestore blobs below if Storage bucket is unavailable
      }
    }

    if (storageMode === "firestore_blobs") {
      blobCount = await storeFileInFirestoreBlobs({
        docId,
        squadId,
        fileBuffer,
      });
    }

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
      mime_type: supported.mimeType,
      storage_path: storagePath,
      storage_mode: storageMode,
      blob_count: blobCount,
      page_count: 0,
      processing_status: "pending",
      error_message: null,
      created_at: now,
    });

    const processingResult = await processAndStoreStudyDocument({
      documentId: docId,
      squadId,
      topicId,
      uploadedBy: user.id,
      fileName: file.name,
      kind: supported.kind,
      mimeType: supported.mimeType,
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
