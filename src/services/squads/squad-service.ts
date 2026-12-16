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

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function newInvite(previous?: string) {
  let code = generateInviteCode();
  while (code === previous) code = generateInviteCode();
  return {
    invite_code: code,
    invite_code_expires_at: new Date(Date.now() + INVITE_LIFETIME_MS).toISOString(),
  };
}

export async function rotateInviteCode(squadId: string, userId: string) {
  const db = getAdminDb();
  const ref = db.collection("squads").doc(squadId);
  return db.runTransaction(async (tx) => {
    const squad = (await tx.get(ref)).data();
    if (squad?.owner_id !== userId) return null;
    const invite = newInvite(squad.invite_code);
    tx.update(ref, invite);
    return invite;
  });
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
  const now = new Date().toISOString();

  const squadRef = db.collection("squads").doc();
  const squadData = {
    id: squadRef.id,
    name: params.name,
    subject: params.subject,
    description: params.description,
    exam_date: params.examDate ?? null,
    owner_id: params.userId,
    ...newInvite(),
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

  const query = db.collection("squads")
    .where("invite_code", "==", normalizedCode)
    .limit(1);

  // A concurrent rotation must invalidate the lookup before membership is written.
  const result = await db.runTransaction(async (tx) => {
    const squadDoc = (await tx.get(query)).docs[0];
    if (!squadDoc) return null;
    const data = squadDoc.data();
    const expiry = data.invite_code_expires_at;
    if (typeof expiry !== "string" || !(Date.parse(expiry) > Date.now())) {
      return null;
    }

    const squad = { ...data, id: squadDoc.id, name: data.name as string };
    const memberRef = db.collection("squad_members").doc(`${squad.id}_${params.userId}`);
    const existing = await tx.get(memberRef);
    if (!existing.exists) {
      tx.set(memberRef, {
        id: memberRef.id,
        squad_id: squad.id,
        user_id: params.userId,
        display_name: params.displayName,
        role: "member",
        joined_at: new Date().toISOString(),
      });
    }
    return { squad, alreadyMember: existing.exists };
  });

  if (result && !result.alreadyMember) {
    await recordStudyActivity({
      squadId: result.squad.id,
      userId: params.userId,
      activityType: "member_joined",
      summary: `${params.displayName} joined "${result.squad.name}"`,
    });
  }
  return result;
}
