import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { SquadShell } from "@/components/layout/SquadShell";
import { FaultLineClient } from "@/components/faultline/FaultLineClient";

export default async function FaultLinePage({
  params,
}: {
  params: Promise<{ squadId: string }>;
}) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);

  return (
    <SquadShell squad={squad} user={user}>
      <FaultLineClient squadId={squadId} />
    </SquadShell>
  );
}
