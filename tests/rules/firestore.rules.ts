import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

let env: RulesTestEnvironment;
const alice = { squad_id: "s", user_id: "alice" };
const bob = { squad_id: "s", user_id: "bob" };
const outsider = { squad_id: "s", user_id: "outsider" };
const squadData = [
  "squads/s", "squad_members/s_alice", "topics/t", "questions/q",
  "quiz_rounds/r", "documents/d", "document_chunks/c", "round_aggregates/r_original",
  "topic_assessments/r_original", "squad_presence/s_bob", "topic_claims/c",
  "resolution_notes/n", "resolution_note_versions/v", "action_proposals/p",
  "bloom_interactions/i", "study_activities/a",
];

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-together",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = db.batch();
    for (const path of squadData) batch.set(db.doc(path), { squad_id: "s" });
    batch.set(db.doc("squad_members/s_alice"), alice);
    batch.set(db.doc("squad_members/s_bob"), bob);
    batch.set(db.doc("squad_presence/s_bob"), bob);
    batch.set(db.doc("squad_presence/s_outsider"), outsider);
    batch.set(db.doc("squad_messages/m"), { ...alice, text: "hello" });
    batch.set(db.doc("squad_message_limits/alice"), { sent_at: [] });
    batch.set(db.doc("question_keys/q"), { correct_option_id: "A" });
    batch.set(db.doc("submissions/r_original_alice"), alice);
    batch.set(db.doc("submissions/r_original_bob"), bob);
    await batch.commit();
  });
});

after(async () => { await env?.cleanup(); });

test("non-members cannot read squad data", async () => {
  const member = env.authenticatedContext("bob").firestore();
  const stranger = env.authenticatedContext("outsider").firestore();
  const guest = env.unauthenticatedContext().firestore();
  for (const path of squadData) {
    await assertSucceeds(getDoc(doc(member, path)));
    await assertFails(getDoc(doc(stranger, path)));
    await assertFails(getDoc(doc(guest, path)));
  }
});

test("no client can read or write question_keys", async () => {
  for (const context of [
    env.authenticatedContext("alice"),
    env.authenticatedContext("outsider"),
    env.unauthenticatedContext(),
  ]) {
    const db = context.firestore();
    const key = doc(db, "question_keys/q");
    await assertFails(getDoc(key));
    await assertFails(setDoc(doc(db, "question_keys/new"), { correct_option_id: "B" }));
    await assertFails(updateDoc(key, { correct_option_id: "B" }));
    await assertFails(deleteDoc(key));
  }
});

test("a user can read only their own submissions", async () => {
  const db = env.authenticatedContext("alice").firestore();
  await assertSucceeds(getDoc(doc(db, "submissions/r_original_alice")));
  await assertFails(getDoc(doc(db, "submissions/r_original_bob")));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "submissions/r_original_alice")));
});

test("only members can write their own squad_presence document", async () => {
  const db = env.authenticatedContext("alice").firestore();
  const own = doc(db, "squad_presence/s_alice");
  const other = doc(db, "squad_presence/s_bob");
  await assertFails(setDoc(doc(db, "squad_presence/wrong"), alice));
  await assertFails(setDoc(own, bob));
  await assertSucceeds(setDoc(own, alice));
  await assertSucceeds(updateDoc(own, { online: true }));
  await assertFails(updateDoc(own, { user_id: "bob" }));
  await assertFails(setDoc(other, alice));
  await assertFails(deleteDoc(other));
  await assertSucceeds(deleteDoc(own));

  const nonmember = env.authenticatedContext("outsider").firestore();
  await assertFails(setDoc(doc(nonmember, "squad_presence/s_outsider"), outsider));
  await assertFails(setDoc(doc(nonmember, "squad_presence/x_outsider"), { ...outsider, squad_id: "x" }));
});

test("former members cannot delete their old squad_presence document", async () => {
  const db = env.authenticatedContext("outsider").firestore();
  await assertFails(deleteDoc(doc(db, "squad_presence/s_outsider")));
});

test("chat messages and rate limits deny all direct client access, including the author", async () => {
  for (const context of [
    env.authenticatedContext("alice"), env.authenticatedContext("bob"),
    env.authenticatedContext("outsider"), env.unauthenticatedContext(),
  ]) {
    const db = context.firestore();
    for (const path of ["squad_messages/m", "squad_message_limits/alice"]) {
      const ref = doc(db, path);
      await assertFails(getDoc(ref));
      await assertFails(setDoc(doc(db, path + "-new"), alice));
      await assertFails(updateDoc(ref, { deleted: true }));
      await assertFails(deleteDoc(ref));
    }
  }
});
