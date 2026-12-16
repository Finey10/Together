import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createHash } from "crypto";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import { verifyPassword } from "@/lib/auth/password";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/http";

const SignInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SignInSchema.parse(body);

    const normalizedEmail = parsed.email.toLowerCase();
    const uid = createHash("sha256")
      .update(normalizedEmail)
      .digest("hex")
      .slice(0, 28);

    const db = getAdminDb();
    const userSnap = await db.collection("users").doc(uid).get();
    const userData = userSnap.data();

    if (
      !userSnap.exists ||
      !userData ||
      !verifyPassword(parsed.password, String(userData.password_hash ?? ""))
    ) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const displayName =
      (userData.display_name as string | undefined) ??
      normalizedEmail.split("@")[0] ??
      "Student";

    const token = signSessionToken({
      uid,
      email: normalizedEmail,
      displayName,
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 5 * 24 * 60 * 60,
    });

    return NextResponse.json({
      user: {
        id: uid,
        email: normalizedEmail,
        displayName,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
