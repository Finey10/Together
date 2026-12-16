import { checkRateLimit } from "@/lib/api/rate-limit";
import { NextResponse } from "next/server";
import { requireApiSquadMember } from "@/lib/auth/squad-auth";
import { handleApiError } from "@/lib/api/http";
import { extractSyllabusTopics } from "@/services/topics/syllabus-service";
import { extractPdfPages } from "@/services/documents/pdf-ingestion";
import {
  extractImageText,
  isSupportedStudyFile,
} from "@/services/documents/image-ingestion";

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
        if (file.size > 10 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Syllabus file exceeds 10 MB limit." },
            { status: 400 }
          );
        }
        const buffer = new Uint8Array(await file.arrayBuffer());
        try {
          if (supported.kind === "image") {
            rawText = await extractImageText(buffer, supported.mimeType);
          } else {
            const { pages } = await extractPdfPages(buffer);
            rawText = pages.map((p) => p.text).join("\n");
          }
        } catch (fileErr) {
          const message =
            fileErr instanceof Error
              ? fileErr.message
              : "Could not read text from this file.";
          return NextResponse.json({ error: message }, { status: 422 });
        }
      } else if (typeof pasted === "string") {
        rawText = pasted;
      }
    } else {
      const body = await request.json();
      rawText = typeof body?.text === "string" ? body.text : "";
    }

    if (rawText.trim().length < 10) {
      return NextResponse.json(
        {
          error:
            "Provide at least 10 characters of syllabus text, a readable PDF, or a clear image.",
        },
        { status: 400 }
      );
    }

    const result = await extractSyllabusTopics(rawText);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
