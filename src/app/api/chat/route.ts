import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  ALLOWED_MODEL_IDS,
  chatRequestSchema,
} from "@/lib/validations";
import {
  buildConversationTitle,
  streamAIResponse,
} from "@/lib/ai/provider";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(session.user.id, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  const { conversationId, message, model: requestedModel, regenerate } = parsed.data;
  const userId = session.user.id;

  const settings = await prisma.userSettings.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  const activeModel =
    requestedModel && (ALLOWED_MODEL_IDS as readonly string[]).includes(requestedModel)
      ? requestedModel
      : settings.model;

  let conversation = conversationId
    ? await prisma.conversation.findFirst({
        where: { id: conversationId, userId },
      })
    : null;

  if (conversationId && !conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        userId,
        title: buildConversationTitle(message),
      },
    });
  }

  if (regenerate) {
    const lastMessage = await prisma.message.findFirst({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "desc" },
    });
    if (lastMessage?.role === "assistant") {
      await prisma.message.delete({ where: { id: lastMessage.id } });
    }
  } else {
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: message,
      },
    });
  }

  const history = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 40,
    select: {
      role: true,
      content: true,
    },
  });

  const formattedHistory = history.map((m) => ({
    role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
    content: m.content,
  }));

  const encoder = new TextEncoder();
  const abortController = new AbortController();

  request.signal.addEventListener("abort", () => {
    abortController.abort();
  });

  const convId = conversation.id;
  const convTitle = conversation.title;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      let fullAssistantText = "";

      try {
        sendEvent({
          type: "meta",
          conversationId: convId,
          title: convTitle,
          model: activeModel,
        });

        for await (const chunk of streamAIResponse({
          model: activeModel,
          messages: formattedHistory,
          systemInstruction: settings.customInstructions,
          signal: abortController.signal,
        })) {
          fullAssistantText += chunk;
          sendEvent({ type: "delta", text: chunk });
        }

        if (fullAssistantText.trim()) {
          const saved = await prisma.message.create({
            data: {
              conversationId: convId,
              role: "assistant",
              content: fullAssistantText,
            },
          });
          await prisma.conversation.update({
            where: { id: convId },
            data: { updatedAt: new Date() },
          });
          sendEvent({ type: "done", messageId: saved.id });
        } else {
          sendEvent({ type: "done", messageId: null });
        }
      } catch (err) {
        if (abortController.signal.aborted) {
          if (fullAssistantText.trim()) {
            await prisma.message.create({
              data: {
                conversationId: convId,
                role: "assistant",
                content: fullAssistantText,
              },
            });
          }
        } else {
          const msg = err instanceof Error ? err.message : "Failed to stream AI response";
          sendEvent({ type: "error", error: msg });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
