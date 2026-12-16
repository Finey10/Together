import { notFound } from "next/navigation";
import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { SquadShell } from "@/components/layout/SquadShell";
import { getRoundClientPayload } from "@/services/assessments/round-service";
import { RoundClient } from "@/components/assessments/RoundClient";

export default async function RoundPage({
  params,
}: {
  params: Promise<{ squadId: string; roundId: string }>;
}) {
  const { squadId, roundId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);

  let initialData;
  try {
    initialData = await getRoundClientPayload({
      roundId,
      squadId,
      userId: user.id,
    });
  } catch {
    notFound();
  }

  return (
    <SquadShell squad={squad} user={user}>
      <RoundClient
        squadId={squadId}
        roundId={roundId}
        initialData={initialData}
      />
    </SquadShell>
  );
}
