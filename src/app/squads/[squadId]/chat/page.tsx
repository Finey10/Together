import { requirePageSquadMember } from "@/lib/auth/squad-auth";
import { SquadShell } from "@/components/layout/SquadShell";
import { ChatClient } from "@/components/chat/ChatClient";

export default async function ChatPage({ params }: { params: Promise<{ squadId: string }> }) {
  const { squadId } = await params;
  const { user, squad } = await requirePageSquadMember(squadId);
  return (
    <SquadShell squad={squad} user={user}>
      <ChatClient key={squadId} squadId={squadId} userId={user.id} owner={user.id === squad.owner_id} />
    </SquadShell>
  );
}
