import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { getDashboardContext } from "@/lib/chat-data";

export default async function DashboardPage() {
  const { user, initialConversations, initialModel } = await getDashboardContext();

  return (
    <ChatWorkspace
      user={user}
      initialConversations={initialConversations}
      initialModel={initialModel}
    />
  );
}
