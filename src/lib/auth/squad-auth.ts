import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  getAdminAuth,
  getAdminDb,
  isFirebaseAdminConfigured,
} from "@/lib/firebase/admin";

const SESSION_COOKIE_NAME = "__session";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  displayName: string;
}

export interface SquadRecord {
  id: string;
  name: string;
  subject: string;
  description: string;
  exam_date: string | null;
  owner_id: string;
  invite_code: string;
  created_at: string;
}

export interface SquadMembershipContext {
  user: AuthenticatedUser;
  squad: SquadRecord;
  role: "owner" | "member";
}

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export async function getOptionalServerUser(): Promise<AuthenticatedUser | null> {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    if (!sessionCookie && !bearerToken) {
      return null;
    }

    const adminAuth = getAdminAuth();
    const decoded = sessionCookie
      ? await adminAuth.verifySessionCookie(sessionCookie, true)
      : await adminAuth.verifyIdToken(bearerToken!, true);

    const db = getAdminDb();
    const profileRef = db.collection("profiles").doc(decoded.uid);
    const profileSnap = await profileRef.get();

    const displayName =
      (profileSnap.data()?.display_name as string | undefined) ??
      decoded.name ??
      decoded.email?.split("@")[0] ??
      "Student";

    if (!profileSnap.exists) {
      await profileRef.set({
        id: decoded.uid,
        display_name: displayName,
        avatar_url: decoded.picture ?? null,
        peer_explainer_opt_in: false,
        created_at: new Date().toISOString(),
      });
    }

    return {
      id: decoded.uid,
      email: decoded.email ?? null,
      displayName,
    };
  } catch {
    return null;
  }
}

export async function requireApiUser(): Promise<AuthenticatedUser> {
  if (!isFirebaseAdminConfigured()) {
    throw new AuthorizationError(
      "Firebase Admin credentials are not configured on the server.",
      503
    );
  }
  const user = await getOptionalServerUser();
  if (!user) {
    throw new AuthorizationError("Authentication required", 401);
  }
  return user;
}

export async function requireApiSquadMember(
  squadId: string
): Promise<SquadMembershipContext> {
  const user = await requireApiUser();
  const db = getAdminDb();

  const memberSnap = await db
    .collection("squad_members")
    .doc(`${squadId}_${user.id}`)
    .get();

  if (!memberSnap.exists) {
    throw new AuthorizationError("You are not a member of this squad", 403);
  }

  const squadSnap = await db.collection("squads").doc(squadId).get();
  if (!squadSnap.exists) {
    throw new AuthorizationError("Squad not found", 404);
  }

  const squadData = squadSnap.data()!;
  return {
    user,
    squad: {
      id: squadSnap.id,
      name: squadData.name as string,
      subject: squadData.subject as string,
      description: (squadData.description as string) ?? "",
      exam_date: (squadData.exam_date as string | null) ?? null,
      owner_id: squadData.owner_id as string,
      invite_code: squadData.invite_code as string,
      created_at: squadData.created_at as string,
    },
    role: (memberSnap.data()?.role as "owner" | "member") ?? "member",
  };
}

export async function requirePageUser(): Promise<AuthenticatedUser> {
  const user = await getOptionalServerUser();
  if (!user) {
    redirect("/auth/sign-in");
  }
  return user;
}

export async function requirePageSquadMember(
  squadId: string
): Promise<SquadMembershipContext> {
  const user = await requirePageUser();
  const db = getAdminDb();

  const memberSnap = await db
    .collection("squad_members")
    .doc(`${squadId}_${user.id}`)
    .get();

  if (!memberSnap.exists) {
    redirect("/dashboard?error=unauthorized_squad");
  }

  const squadSnap = await db.collection("squads").doc(squadId).get();
  if (!squadSnap.exists) {
    redirect("/dashboard?error=squad_not_found");
  }

  const squadData = squadSnap.data()!;
  return {
    user,
    squad: {
      id: squadSnap.id,
      name: squadData.name as string,
      subject: squadData.subject as string,
      description: (squadData.description as string) ?? "",
      exam_date: (squadData.exam_date as string | null) ?? null,
      owner_id: squadData.owner_id as string,
      invite_code: squadData.invite_code as string,
      created_at: squadData.created_at as string,
    },
    role: (memberSnap.data()?.role as "owner" | "member") ?? "member",
  };
}
