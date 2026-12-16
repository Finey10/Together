import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createHash } from "crypto";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import { hashPassword } from "@/lib/auth/password";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/http";

const SignUpSchema = z.object({
  displayName: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SignUpSchema.parse(body);

    const normalizedEmail = parsed.email.toLowerCase();
    const uid = createHash("sha256")
      .update(normalizedEmail)
      .digest("hex")
      .slice(0, 28);

    const db = getAdminDb();
    const userRef = db.collection("users").doc(uid);
    const profileRef = db.collection("profiles").doc(uid);
    const now = new Date().toISOString();

    const created = await db.runTransaction(async (tx) => {
      const existing = await tx.get(userRef);
      if (existing.exists) {
        return false;
      }

      tx.set(userRef, {
        id: uid,
        email: normalizedEmail,
        display_name: parsed.displayName,
        password_hash: hashPassword(parsed.password),
        created_at: now,
      });

      tx.set(profileRef, {
        id: uid,
        display_name: parsed.displayName,
        avatar_url: null,
        peer_explainer_opt_in: false,
        created_at: now,
      });

      return true;
    });

    if (!created) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const token = signSessionToken({
      uid,
      email: normalizedEmail,
      displayName: parsed.displayName,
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

    return NextResponse.json(
      {
        user: {
          id: uid,
          email: normalizedEmail,
          displayName: parsed.displayName,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
