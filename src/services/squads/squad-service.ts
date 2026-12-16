import { randomBytes } from "crypto";
import { getAdminDb } from "@/lib/firebase/admin";

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let code = "TG-";
  for (let i = 0; i < 6; i += 1) {
    code += chars[bytes[i]! % chars.length];
  }
  return code;
}

export async function recordStudyActivity(params: {
  squadId: string;
  userId: string;
  activityType: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  const db = getAdminDb();
  await db.collection("study_activities").add({
    squad_id: params.squadId,
    user_id: params.userId,
    activity_type: params.activityType,
    summary: params.summary,
    metadata: params.metadata ?? {},
    created_at: new Date().toISOString(),
  });
}

export async function createSquadForUser(params: {
  userId: string;
  displayName: string;
  name: string;
  subject: string;
  description: string;
  examDate?: string | null;
}) {
  const db = getAdminDb();
  const inviteCode = generateInviteCode();
  const now = new Date().toISOString();

  const squadRef = db.collection("squads").doc();
  const squadData = {
    id: squadRef.id,
    name: params.name,
    subject: params.subject,
    description: params.description,
    exam_date: params.examDate ?? null,
    owner_id: params.userId,
    invite_code: inviteCode,
    created_at: now,
  };

  const memberRef = db
    .collection("squad_members")
    .doc(`${squadRef.id}_${params.userId}`);

  await db.runTransaction(async (tx) => {
    tx.set(squadRef, squadData);
    tx.set(memberRef, {
      id: memberRef.id,
      squad_id: squadRef.id,
      user_id: params.userId,
      display_name: params.displayName,
      role: "owner",
      joined_at: now,
    });
  });

  await recordStudyActivity({
    squadId: squadRef.id,
    userId: params.userId,
    activityType: "squad_created",
    summary: `Created squad "${squadData.name}" for ${squadData.subject}`,
  });

  return squadData;
}

export async function joinSquadByInviteCode(params: {
  userId: string;
  displayName: string;
  inviteCode: string;
}) {
  const db = getAdminDb();
  const normalizedCode = params.inviteCode.trim().toUpperCase();

  const snap = await db
    .collection("squads")
    .where("invite_code", "==", normalizedCode)
    .limit(1)
    .get();

  if (snap.empty) {
    return { error: "Invalid invite code. No matching squad found." as const };
  }

  const squadDoc = snap.docs[0]!;
  const squad = { id: squadDoc.id, ...squadDoc.data() } as {
    id: string;
    name: string;
    subject: string;
    description: string;
    exam_date: string | null;
    owner_id: string;
    invite_code: string;
    created_at: string;
  };

  const memberRef = db
    .collection("squad_members")
    .doc(`${squad.id}_${params.userId}`);
  const existing = await memberRef.get();

  if (existing.exists) {
    return { squad, alreadyMember: true as const };
  }

  await memberRef.set({
    id: memberRef.id,
    squad_id: squad.id,
    user_id: params.userId,
    display_name: params.displayName,
    role: "member",
    joined_at: new Date().toISOString(),
  });

  await recordStudyActivity({
    squadId: squad.id,
    userId: params.userId,
    activityType: "member_joined",
    summary: `${params.displayName} joined "${squad.name}"`,
  });

  return { squad, alreadyMember: false as const };
}
