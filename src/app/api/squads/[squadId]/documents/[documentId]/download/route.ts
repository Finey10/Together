import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ squadId: string; documentId: string }> }
) {
  try {
    const { squadId, documentId } = await context.params;
    await requireApiSquadMember(squadId);
    const db = getAdminDb();

    const docSnap = await db.collection("documents").doc(documentId).get();
    const doc = docSnap.data();

    if (!docSnap.exists || !doc || doc.squad_id !== squadId) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const raw = new URL(request.url).searchParams.get("raw") === "1";

    if (doc.storage_mode === "firestore_blobs") {
      if (!raw) {
        return NextResponse.json({
          url: `/api/squads/${squadId}/documents/${documentId}/download?raw=1`,
          fileName: doc.file_name,
        });
      }

      const blobSnap = await db
        .collection("document_blobs")
        .where("document_id", "==", documentId)
        .get();

      if (blobSnap.empty) {
        return NextResponse.json(
          { error: "PDF binary content not found." },
          { status: 404 }
        );
      }

      const buffers = blobSnap.docs
        .map((d) => d.data())
        .sort((a, b) => Number(a.part_index ?? 0) - Number(b.part_index ?? 0))
        .map((part) => Buffer.from(String(part.data_base64 ?? ""), "base64"));

      const fileBuffer = Buffer.concat(buffers);
      const safeName = String(doc.file_name ?? "document.pdf").replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );
      const contentType = String(doc.mime_type ?? "application/pdf");

      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `inline; filename="${safeName}"`,
          "Cache-Control": "private, max-age=120",
        },
      });
    }

    const bucket = getAdminStorage().bucket();
    const file = bucket.file(doc.storage_path as string);
    const [signedUrl] = await file.getSignedUrl({
      action: "read",
      expires: Date.now() + 120 * 1000,
    });

    return NextResponse.json({
      url: signedUrl,
      fileName: doc.file_name,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
