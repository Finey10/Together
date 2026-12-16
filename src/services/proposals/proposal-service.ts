import { getAdminDb } from "@/lib/firebase/admin";
import { recordStudyActivity } from "@/services/squads/squad-service";

export class ProposalServiceError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function resolveActionProposal(params: {
  proposalId: string;
  squadId: string;
  userId: string;
  userDisplayName: string;
  decision: "approved" | "rejected";
}) {
  const db = getAdminDb();
  const proposalRef = db.collection("action_proposals").doc(params.proposalId);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(proposalRef);
    const proposal = snap.data();

    if (!snap.exists || !proposal || proposal.squad_id !== params.squadId) {
      throw new ProposalServiceError("Action proposal not found.", 404);
    }

    if (proposal.approval_status !== "pending") {
      throw new ProposalServiceError(
        `Proposal was already ${proposal.approval_status}.`,
        409
      );
    }

    if (proposal.created_by === params.userId) {
      const members = await tx.get(
        db.collection("squad_members").where("squad_id", "==", params.squadId).limit(2)
      );
      if (members.size !== 1 || members.docs[0]?.data().user_id !== params.userId) {
        throw new ProposalServiceError(
          "Another squad member must review your proposal.",
          403
        );
      }
    }

    const now = new Date().toISOString();
    tx.update(proposalRef, {
      approval_status: params.decision,
      approved_by: params.userId,
      resolved_at: now,
    });

    if (
      params.decision === "approved" &&
      proposal.action_type === "propose_resolution_note"
    ) {
      const data = (proposal.proposal_data as Record<string, unknown>) ?? {};
      const topicId =
        (data.topicId as string) || (proposal.topic_id as string) || "";
      const title = (data.title as string) || "Resolution Note";
      const content = (data.content as string) || "";
      const sourceReferences = Array.isArray(data.sourceReferences)
        ? data.sourceReferences
        : [];

      const noteRef = db.collection("resolution_notes").doc();
      tx.set(noteRef, {
        id: noteRef.id,
        squad_id: params.squadId,
        topic_id: topicId,
        round_id: (data.roundId as string | null) ?? null,
        title,
        content,
        source_references: sourceReferences,
        version: 1,
        created_by: proposal.created_by,
        created_by_name: "Bloom + Squad",
        approved_by: params.userId,
        approved_by_name: params.userDisplayName,
        approval_status: "approved",
        created_at: now,
        updated_at: now,
      });

      const verRef = db.collection("resolution_note_versions").doc();
      tx.set(verRef, {
        id: verRef.id,
        note_id: noteRef.id,
        squad_id: params.squadId,
        version: 1,
        content,
        edited_by: params.userId,
        edited_by_name: params.userDisplayName,
        created_at: now,
      });
    }

    return {
      id: snap.id,
      ...proposal,
      approval_status: params.decision,
      approved_by: params.userId,
      resolved_at: now,
    } as Record<string, unknown>;
  });

  if (params.decision === "approved") {
    await recordStudyActivity({
      squadId: params.squadId,
      userId: params.userId,
      activityType: "proposal_approved",
      summary: `Approved Bloom proposal: ${String(updated.summary ?? "")}`,
      metadata: {
        proposalId: params.proposalId,
        actionType: updated.action_type,
      },
    });
  }

  return updated;
}
