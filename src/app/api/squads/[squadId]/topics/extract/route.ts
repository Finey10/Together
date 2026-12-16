import { checkRateLimit } from "@/lib/api/rate-limit";
import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { handleApiError } from "@/lib/api/http";
import { extractSyllabusTopics } from "@/services/topics/syllabus-service";
import { extractPdfPages } from "@/services/documents/pdf-ingestion";

export async function POST(
  request: Request,
  context: { params: Promise<{ squadId: string }> }
) {
  try {
    const { squadId } = await context.params;
    const { user } = await requireApiSquadMember(squadId);
    const limited = checkRateLimit(user.id, "extractTopics");
    if (limited) return limited;

    const contentType = request.headers.get("content-type") ?? "";
    let rawText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const pasted = formData.get("text");

      if (file instanceof File) {
        if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
          return NextResponse.json(
            { error: "Only text-based PDF files are supported for syllabus upload." },
            { status: 400 }
          );
        }
        if (file.size > 10 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Syllabus PDF exceeds 10 MB limit." },
            { status: 400 }
          );
        }
        const buffer = new Uint8Array(await file.arrayBuffer());
        const { pages } = await extractPdfPages(buffer);
        rawText = pages.map((p) => p.text).join("\n");
      } else if (typeof pasted === "string") {
        rawText = pasted;
      }
    } else {
      const body = await request.json();
      rawText = typeof body?.text === "string" ? body.text : "";
    }

    if (rawText.trim().length < 10) {
      return NextResponse.json(
        { error: "Provide at least 10 characters of syllabus text or a readable PDF." },
        { status: 400 }
      );
    }

    const result = await extractSyllabusTopics(rawText);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
