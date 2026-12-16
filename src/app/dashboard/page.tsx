import { requirePageUser } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { TopNav } from "@/components/layout/TopNav";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const user = await requirePageUser();
  const db = getAdminDb();

  const memberSnap = await db
    .collection("squad_members")
    .where("user_id", "==", user.id)
    .get();

  const squads = (
    await Promise.all(
      memberSnap.docs.map(async (m) => {
        const mData = m.data();
        const squadSnap = await db
          .collection("squads")
          .doc(mData.squad_id as string)
          .get();
        if (!squadSnap.exists) return null;
        const sq = squadSnap.data()!;
        return {
          id: squadSnap.id,
          name: sq.name as string,
          subject: sq.subject as string,
          description: (sq.description as string) ?? "",
          exam_date: (sq.exam_date as string | null) ?? null,
          invite_code: sq.invite_code as string,
          role: (mData.role as "owner" | "member") ?? "member",
          joined_at: (mData.joined_at as string) ?? "",
        };
      })
    )
  )
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => b.joined_at.localeCompare(a.joined_at));

  const squadIds = squads.map((s) => s.id);
  const activities: Array<{
    id: string;
    squad_id: string;
    activity_type: string;
    summary: string;
    created_at: string;
  }> = [];

  if (squadIds.length > 0) {
    // Query per squad (avoids Firestore 10/30 `in` limit and composite index requirements)
    const actSnaps = await Promise.all(
      squadIds.slice(0, 10).map((sid) =>
        db.collection("study_activities").where("squad_id", "==", sid).get()
      )
    );
    for (const snap of actSnaps) {
      for (const doc of snap.docs) {
        const d = doc.data();
        activities.push({
          id: doc.id,
          squad_id: d.squad_id as string,
          activity_type: d.activity_type as string,
          summary: d.summary as string,
          created_at: d.created_at as string,
        });
      }
    }
    activities.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const profileSnap = await db.collection("profiles").doc(user.id).get();
  const peerExplainerOptIn =
    (profileSnap.data()?.peer_explainer_opt_in as boolean | undefined) ?? true;

  return (
    <div className="min-h-screen bg-[#F7F7FC]">
      <TopNav userDisplayName={user.displayName} />
      <DashboardClient
        user={{
          id: user.id,
          displayName: user.displayName,
          peerExplainerOptIn,
        }}
        initialSquads={squads}
        activities={activities.slice(0, 12)}
      />
    </div>
  );
}
