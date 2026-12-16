import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { handleApiError } from "@/lib/api/http";

export async function GET(
  _request: Request,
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
