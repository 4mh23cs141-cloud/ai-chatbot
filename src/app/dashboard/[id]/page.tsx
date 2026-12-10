import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { getDashboardContext } from "@/lib/chat-data";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, initialConversations, initialModel } = await getDashboardContext();

  const conversation = await prisma.conversation.findFirst({
    where: { id, userId: user.id },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, content: true },
      },
    },
  });

  if (!conversation) {
    redirect("/dashboard");
  }

  return (
    <ChatWorkspace
      user={user}
      initialConversations={initialConversations}
      initialConversationId={conversation.id}
      initialMessages={conversation.messages.map((m) => ({
        id: m.id,
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      }))}
      initialModel={initialModel}
    />
  );
}
