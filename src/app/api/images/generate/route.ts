import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { buildConversationTitle } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const rate = checkRateLimit(userId, 5, 60_000);
    if (!rate.allowed) {
        return NextResponse.json(
            { error: `Image generation limit reached. Try again in ${rate.retryAfterSeconds}s.` },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
        );
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { prompt, conversationId } = (body ?? {}) as {
        prompt?: unknown;
        conversationId?: unknown;
    };
    if (typeof prompt !== "string" || !prompt.trim()) {
        return NextResponse.json({ error: "Please enter a description for the image." }, { status: 400 });
    }
    if (prompt.length > 2000) {
        return NextResponse.json({ error: "Image prompts must be 2,000 characters or fewer." }, { status: 400 });
    }

    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return NextResponse.json(
            { error: "Image generation is not configured. Add GOOGLE_API_KEY to your server .env file and restart the app." },
            { status: 503 }
        );
    }

    let conversation = typeof conversationId === "string"
        ? await prisma.conversation.findFirst({ where: { id: conversationId, userId } })
        : null;
    if (conversationId && !conversation) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    if (!conversation) {
        conversation = await prisma.conversation.create({
            data: { userId, title: buildConversationTitle(prompt.trim()) },
        });
    }

    await prisma.message.create({
        data: { conversationId: conversation.id, role: "user", content: prompt.trim() },
    });

    try {
        const imageModel = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(imageModel)}:generateContent`;
        const upstream = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt.trim() }] }],
                generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
            }),
            signal: request.signal,
        });

        if (!upstream.ok) {
            const details = await upstream.text().catch(() => "");
            throw new Error(`Gemini image API error (${upstream.status}): ${details.slice(0, 400) || upstream.statusText}`);
        }

        const result = await upstream.json() as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string; inlineData?: { mimeType?: string; data?: string } }> } }>;
        };
        const parts = result.candidates?.[0]?.content?.parts ?? [];
        const imagePart = parts.find((part) => part.inlineData?.data);
        const mimeType = imagePart?.inlineData?.mimeType || "image/png";
        const imageBase64 = imagePart?.inlineData?.data;
        const generatedText = parts.map((part) => part.text).filter(Boolean).join("\n").trim();

        if (!imageBase64 || !["image/png", "image/jpeg", "image/webp"].includes(mimeType)) {
            throw new Error(generatedText || "The image model did not return an image. Try a more specific prompt.");
        }

        const imageData = `data:${mimeType};base64,${imageBase64}`;
        // Store the image in the assistant message so it remains visible when the chat is reopened.
        const savedContent = `${generatedText ? `${generatedText}\n\n` : ""}[[NEXUS_IMAGE:${imageData}]]`;
        const saved = await prisma.message.create({
            data: { conversationId: conversation.id, role: "assistant", content: savedContent },
        });
        await prisma.conversation.update({
            where: { id: conversation.id },
            data: { updatedAt: new Date() },
        });

        return NextResponse.json({
            conversationId: conversation.id,
            title: conversation.title,
            messageId: saved.id,
            content: savedContent,
            imageData,
            text: generatedText,
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Image generation failed";
        return NextResponse.json({ error: message }, { status: 502 });
    }
}
