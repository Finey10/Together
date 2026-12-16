import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/squad-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { CreateSquadSchema } from "@/lib/validation/schemas";
import { createSquadForUser } from "@/services/squads/squad-service";
import { handleApiError } from "@/lib/api/http";

export async function GET() {
  try {
    const user = await requireApiUser();
    const db = getAdminDb();

    const memberSnap = await db
      .collection("squad_members")
      .where("user_id", "==", user.id)
      .get();

    const squads = await Promise.all(
      memberSnap.docs.map(async (m) => {
        const mData = m.data();
        const squadSnap = await db
          .collection("squads")
          .doc(mData.squad_id as string)
          .get();
        if (!squadSnap.exists) return null;
        return {
          role: mData.role,
          joined_at: mData.joined_at,
          squad: { id: squadSnap.id, ...squadSnap.data() },
        };
      })
    );

    return NextResponse.json({
      squads: squads.filter((s) => s !== null),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const parsed = CreateSquadSchema.parse(body);

    const squad = await createSquadForUser({
      userId: user.id,
      displayName: user.displayName,
      name: parsed.name,
      subject: parsed.subject,
      description: parsed.description ?? "",
      examDate: parsed.examDate ?? null,
    });

    return NextResponse.json({ squad }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
