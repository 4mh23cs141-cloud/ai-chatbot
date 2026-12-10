export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type StreamChatOptions = {
  model: string;
  messages: ChatMessage[];
  systemInstruction?: string | null;
  signal?: AbortSignal;
};

/**
 * Streams assistant tokens from the configured AI provider (Google Gemini by default).
 * To switch to OpenAI or Anthropic, replace the body of `streamAIResponse` while
 * keeping the same AsyncGenerator<string> return contract.
 */
export async function* streamAIResponse({
  model,
  messages,
  systemInstruction,
  signal,
}: StreamChatOptions): AsyncGenerator<string> {
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GOOGLE_API_KEY in server environment (.env)");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse`;

  const payload: Record<string, unknown> = {
    contents: messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    generationConfig: {
      temperature: 0.7,
    },
  };

  if (systemInstruction?.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemInstruction.trim() }],
    };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Gemini API error (${response.status}): ${errText.slice(0, 300) || response.statusText}`
    );
  }

  if (!response.body) {
    throw new Error("Gemini API returned an empty response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;

        try {
          const parsed = JSON.parse(jsonStr) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const parts = parsed.candidates?.[0]?.content?.parts ?? [];
          for (const part of parts) {
            if (part.text) {
              yield part.text;
            }
          }
        } catch {
          // Ignore partial or non-JSON SSE heartbeat lines
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function buildConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New Chat";
  return cleaned.length > 48 ? `${cleaned.slice(0, 48).trimEnd()}...` : cleaned;
}
