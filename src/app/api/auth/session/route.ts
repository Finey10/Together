import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";

const SESSION_COOKIE_NAME = "__session";
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

const SessionSchema = z.object({
  idToken: z.string().min(10),
  displayName: z.string().trim().min(2).max(60).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SessionSchema.parse(body);

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(parsed.idToken, true);

    const sessionCookie = await adminAuth.createSessionCookie(parsed.idToken, {
      expiresIn: FIVE_DAYS_MS,
    });

    const db = getAdminDb();
    const profileRef = db.collection("profiles").doc(decoded.uid);
    const profileSnap = await profileRef.get();

    const resolvedName =
      parsed.displayName ||
      decoded.name ||
      decoded.email?.split("@")[0] ||
      "Student";

    if (!profileSnap.exists) {
      await profileRef.set({
        id: decoded.uid,
        display_name: resolvedName,
        avatar_url: decoded.picture ?? null,
        peer_explainer_opt_in: false,
        created_at: new Date().toISOString(),
      });
    } else if (parsed.displayName) {
      await profileRef.update({ display_name: parsed.displayName });
    }

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: FIVE_DAYS_MS / 1000,
    });

    return NextResponse.json({
      authenticated: true,
      uid: decoded.uid,
      displayName: profileSnap.exists
        ? (profileSnap.data()?.display_name as string) ?? resolvedName
        : resolvedName,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create session cookie.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return NextResponse.json({ authenticated: false });
}
