import { randomBytes } from "node:crypto";
import { AuthorizationError, type SquadMembershipContext } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { DiscordInviteSchema, MessageSchema } from "@/lib/validation/chat";

export const MESSAGE_LIMIT = 20;
const MINUTE = 60_000;

// Serialize changes per squad so a timestamp-only cursor cannot skip simultaneous writes.
function nextChange(previous?: string) {
  return new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString();
}

export async function listMessages(
  { squad }: SquadMembershipContext,
  { since, limit }: { since?: string; limit: number }
) {
  const discord = DiscordInviteSchema.safeParse(squad.discord_invite_link);
  const discordInviteLink = discord.success ? discord.data : null;
  // Membership verification already read the squad. Avoid another read on quiet polls.
  if (since && squad.chat_changed_at && since >= squad.chat_changed_at) {
    return { messages: [], cursor: since, hasMore: false, discordInviteLink };
  }
  const query = getAdminDb().collection("squad_messages").where("squad_id", "==", squad.id);
  const page = since
    ? await query.where("changed_at", ">", since).orderBy("changed_at", "asc").limit(limit + 1).get()
    : await query.orderBy("created_at", "desc").limit(limit).get();
  const rows = page.docs.slice(0, limit).map(d => d.data());
  // The initial watermark was read before the query, so a concurrent change may replay but cannot be missed.
  const cursor = since ? rows.at(-1)?.changed_at ?? since : squad.chat_changed_at ?? rows[0]?.created_at ?? null;
  if (!since) rows.reverse();
  const messages = rows.map(row => MessageSchema.parse({ ...row, text: row.deleted ? "" : row.text }));
  return { messages, cursor, hasMore: page.docs.length > limit, discordInviteLink };
}

export async function sendMessage({ squad, user }: SquadMembershipContext, text: string) {
  const db = getAdminDb();
  const ref = db.collection("squad_messages").doc();
  const squadRef = db.collection("squads").doc(squad.id);
  const limitRef = db.collection("squad_message_limits").doc(user.id);
  return db.runTransaction(async tx => {
    const recent: number[] = (await tx.get(limitRef)).data()?.sent_at ?? [];
    const now = Date.now();
    const active = recent.filter(t => t > now - MINUTE);
    if (active.length >= MESSAGE_LIMIT) {
      return { retryAfter: Math.ceil((Math.min(...active) + MINUTE - now) / 1000) };
    }
    const current = (await tx.get(squadRef)).data();
    if (!current) throw new AuthorizationError("Squad not found.", 404);
    const created_at = nextChange(current.chat_changed_at);
    const message = {
      id: ref.id, squad_id: squad.id, user_id: user.id, display_name: user.displayName,
      text, created_at, deleted: false,
    };
    tx.set(limitRef, { sent_at: [...active, now] });
    tx.update(squadRef, { chat_changed_at: created_at });
    tx.create(ref, { ...message, changed_at: created_at });
    return { message };
  });
}

export async function deleteMessage({ squad, user }: SquadMembershipContext, messageId: string) {
  const db = getAdminDb();
  const ref = db.collection("squad_messages").doc(messageId);
  const squadRef = db.collection("squads").doc(squad.id);
  return db.runTransaction(async tx => {
    const row = (await tx.get(ref)).data();
    if (!row || row.squad_id !== squad.id) throw new AuthorizationError("Message not found.", 404);
    const current = (await tx.get(squadRef)).data();
    if (!current) throw new AuthorizationError("Squad not found.", 404);
    if (row.user_id !== user.id && current.owner_id !== user.id) {
      throw new AuthorizationError("Only the author or squad owner can delete a message.");
    }
    if (!row.deleted) {
      const changed_at = nextChange(current.chat_changed_at);
      tx.update(ref, { deleted: true, text: "", changed_at });
      tx.update(squadRef, { chat_changed_at: changed_at });
    }
    return MessageSchema.parse({ ...row, text: "", deleted: true });
  });
}

export async function callRoom({ squad, user }: SquadMembershipContext, regenerate: boolean) {
  const db = getAdminDb();
  const ref = db.collection("squads").doc(squad.id);
  return db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data();
    if (!current) throw new AuthorizationError("Squad not found.", 404);
    if (regenerate && current.owner_id !== user.id) {
      throw new AuthorizationError("Only the squad owner can regenerate the call link.");
    }
    let roomId = current.roomId;
    if (regenerate || typeof roomId !== "string" || !/^[a-f0-9]{48}$/.test(roomId)) {
      roomId = randomBytes(24).toString("hex");
      tx.update(ref, { roomId });
    }
    return "https://meet.jit.si/together-" + roomId;
  });
}
