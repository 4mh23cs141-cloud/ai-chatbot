"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Bot,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Paperclip,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Square,
  Trash2,
  User as UserIcon,
  WandSparkles,
  X,
} from "lucide-react";
import { AVAILABLE_MODELS } from "@/lib/validations";
import { MarkdownContent } from "@/components/chat/MarkdownContent";

export type SidebarConversation = {
  id: string;
  title: string;
  updatedAt: string;
};

export type UIMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type ChatWorkspaceProps = {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  initialConversations: SidebarConversation[];
  initialConversationId?: string | null;
  initialMessages?: UIMessage[];
  initialModel: string;
};

const SUGGESTIONS = [
  "Help me make sense of a big idea",
  "Write a clean TypeScript utility",
  "Explain something in a simpler way",
  "Help me plan a focused week",
];

export function ChatWorkspace({
  user,
  initialConversations,
  initialConversationId = null,
  initialMessages = [],
  initialModel,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const [conversations, setConversations] = useState<SidebarConversation[]>(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<UIMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [model, setModel] = useState(initialModel);
  const [searchQuery, setSearchQuery] = useState("");

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => { recognitionRef.current?.stop(); };
  }, []);

  async function handleImportFile(file?: File) {
    if (!file) return;
    const allowed = /\.(txt|md|csv|json|log)$/i.test(file.name) ||
      ["text/plain", "text/markdown", "text/csv", "application/json"].includes(file.type);
    if (!allowed) {
      setError("Please import a TXT, MD, CSV, JSON, or LOG text file. PDF and DOCX import are not enabled in this chat yet.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("The imported text file must be smaller than 2 MB.");
      return;
    }
    try {
      const contents = await file.text();
      if (!contents.trim()) {
        setError("That file is empty.");
        return;
      }
      setInput((current) => current.trim() ? `${current}\n\n${contents}` : contents);
      setError(null);
      textareaRef.current?.focus();
    } catch {
      setError("Could not read that file. Please try another text file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function toggleVoiceInput() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    type SpeechResultEvent = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> };
    type SpeechRecognitionLike = {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: ((event: SpeechResultEvent) => void) | null;
      onerror: ((event: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void; stop: () => void;
    };
    const browserWindow = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecognitionCtor = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setVoiceSupported(false);
      setError("Voice typing is not supported in this browser. Try Chrome or Edge, or type your message.");
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      const spoken = Array.from(event.results).slice(event.resultIndex).map((result) => result[0]?.transcript ?? "").join(" ").trim();
      if (spoken) setInput((current) => current.trim() ? `${current.trim()} ${spoken}` : spoken);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setError(event.error === "not-allowed" ? "Microphone permission was blocked. Allow microphone access in your browser settings." : `Voice typing stopped: ${event.error}. Please try again.`);
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };
    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      setError(null);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Could not start voice typing. Check microphone permission and try again.");
    }
  }

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  function handleNewChat() {
    if (isStreaming) return;
    setActiveId(null);
    setMessages([]);
    setError(null);
    setIsMobileSidebarOpen(false);
    router.push("/dashboard");
    textareaRef.current?.focus();
  }

  async function selectConversation(id: string) {
    if (isStreaming) return;
    setError(null);
    setIsMobileSidebarOpen(false);
    setActiveId(id);

    try {
      const res = await fetch(`/api/conversations/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load conversation");
        return;
      }
      setMessages(
        (data.conversation.messages ?? []).map((m: { id: string; role: string; content: string }) => ({
          id: m.id,
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        }))
      );
      window.history.replaceState(null, "", `/dashboard/${id}`);
    } catch {
      setError("Network error while loading conversation.");
    }
  }

  function looksLikeImagePrompt(prompt: string) {
    return /\b(create|generate|draw|make|design|render)\b.{0,45}\b(image|picture|photo|illustration|artwork|logo|wallpaper)\b|\b(image|picture|photo|illustration|artwork|logo|wallpaper)\b.{0,35}\b(of|for|showing)\b/i.test(prompt);
  }

  async function generateImage(promptText: string) {
    const prompt = promptText.trim();
    if (!prompt || isStreaming) return;

    setError(null);
    const userTempId = `temp-user-${Date.now()}`;
    const assistantTempId = `temp-assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userTempId, role: "user", content: prompt },
      { id: assistantTempId, role: "assistant", content: "" },
    ]);
    setInput("");
    setIsStreaming(true);

    try {
      const response = await fetch("/api/images/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId ?? undefined, prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Image generation failed");

      setActiveId(data.conversationId);
      setConversations((prev) => {
        const item: SidebarConversation = {
          id: data.conversationId,
          title: data.title ?? "Image generation",
          updatedAt: new Date().toISOString(),
        };
        return [item, ...prev.filter((conversation) => conversation.id !== item.id)];
      });
      window.history.replaceState(null, "", `/dashboard/${data.conversationId}`);
      setMessages((prev) => prev.map((message) =>
        message.id === assistantTempId
          ? { ...message, id: data.messageId, content: data.content }
          : message
      ));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Image generation failed";
      setError(message);
      setMessages((prev) => prev.filter((message) => message.id !== assistantTempId));
    } finally {
      setIsStreaming(false);
    }
  }

  async function streamPrompt(promptText: string, options?: { regenerate?: boolean }) {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;
    if (!options?.regenerate && looksLikeImagePrompt(trimmed)) {
      await generateImage(trimmed);
      return;
    }

    setError(null);
    const isRegenerate = Boolean(options?.regenerate);
    const assistantTempId = `temp-assistant-${Date.now()}`;

    if (isRegenerate) {
      setMessages((prev) => {
        const withoutLastAssistant =
          prev.length > 0 && prev[prev.length - 1].role === "assistant"
            ? prev.slice(0, -1)
            : prev;
        return [...withoutLastAssistant, { id: assistantTempId, role: "assistant", content: "" }];
      });
    } else {
      const userTempId = `temp-user-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { id: userTempId, role: "user", content: trimmed },
        { id: assistantTempId, role: "assistant", content: "" },
      ]);
      setInput("");
    }

    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: activeId ?? undefined,
          message: trimmed,
          model,
          regenerate: isRegenerate,
        }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to get response from AI");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const evt of events) {
          const line = evt
            .split("\n")
            .find((l) => l.startsWith("data:"));
          if (!line) continue;

          const raw = line.slice(5).trim();
          if (!raw) continue;

          const data = JSON.parse(raw) as {
            type: string;
            conversationId?: string;
            title?: string;
            text?: string;
            messageId?: string;
            error?: string;
          };

          if (data.type === "meta" && data.conversationId) {
            const newId = data.conversationId;
            const newTitle = data.title ?? "New Chat";
            setActiveId(newId);
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === newId);
              const updatedItem: SidebarConversation = {
                id: newId,
                title: newTitle,
                updatedAt: new Date().toISOString(),
              };
              if (exists) {
                return [updatedItem, ...prev.filter((c) => c.id !== newId)];
              }
              return [updatedItem, ...prev];
            });
            window.history.replaceState(null, "", `/dashboard/${newId}`);
          } else if (data.type === "delta" && data.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantTempId ? { ...m, content: m.content + data.text } : m
              )
            );
          } else if (data.type === "done" && data.messageId) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantTempId ? { ...m, id: data.messageId! } : m))
            );
          } else if (data.type === "error") {
            throw new Error(data.error ?? "Streaming failed");
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : "Failed to generate response";
        setError(msg);
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantTempId && m.content.trim() === ""))
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  }

  async function handleCopyMessage(id: string, content: string) {
    try {
      const copyText = content.replace(/\[\[NEXUS_IMAGE:[\s\S]*?\]\]/g, "[Generated image]").trim();
      await navigator.clipboard.writeText(copyText);
      setCopiedMessageId(id);
      window.setTimeout(() => setCopiedMessageId((current) => current === id ? null : current), 2000);
    } catch {
      setError("Unable to copy the response. Please try again.");
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  function handleRegenerate() {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMessage) return;
    void streamPrompt(lastUserMessage.content, { regenerate: true });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void streamPrompt(input);
    }
  }

  async function handleSaveRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }

    try {
      const res = await fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (res.ok) {
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c))
        );
      }
    } finally {
      setEditingId(null);
    }
  }

  async function handleDeleteConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (!res.ok) return;

    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
      router.push("/dashboard");
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-zinc-100 dark:bg-zinc-900/70">
      <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <WandSparkles className="h-4 w-4" />
          </div>
          <span className="text-sm">Nexus AI</span>
        </Link>
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200 md:hidden dark:hover:bg-zinc-800"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={handleNewChat}
          disabled={isStreaming}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {filteredConversations.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-zinc-500">
            {searchQuery ? "No matching chats." : "No conversations yet."}
          </p>
        ) : (
          <ul className="space-y-1">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeId;
              const isEditing = editingId === conv.id;

              return (
                <li
                  key={conv.id}
                  className={`group flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition ${isActive
                    ? "bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/50"
                    }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleSaveRename(conv.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="w-full rounded border border-indigo-500 bg-white px-2 py-0.5 text-xs text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveRename(conv.id)}
                        className="rounded p-1 text-emerald-600 hover:bg-zinc-300 dark:text-emerald-400 dark:hover:bg-zinc-700"
                        aria-label="Save title"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void selectConversation(conv.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate text-xs">{conv.title}</span>
                      </button>
                      <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(conv.id);
                            setEditingTitle(conv.title);
                          }}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-300 hover:text-zinc-900 dark:hover:bg-zinc-700 dark:hover:text-white"
                          aria-label="Rename chat"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(conv.id)}
                          className="rounded p-1 text-zinc-500 hover:bg-red-500/15 hover:text-red-500"
                          aria-label="Delete chat"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex items-center gap-2.5 px-1">
          {user.image ? (
            <img
              src={user.image}
              alt={user.name ?? "Avatar"}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600/20 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
              {(user.name ?? user.email).charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{user.name ?? "User"}</p>
            <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <Link
            href="/profile"
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <UserIcon className="h-3 w-3" />
            Profile
          </Link>
          <Link
            href="/settings"
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Settings className="h-3 w-3" />
            Settings
          </Link>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <LogOut className="h-3 w-3" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  const canRegenerate =
    !isStreaming && messages.some((m) => m.role === "user") && messages.length > 0;

  return (
    <div className="nexus-workspace flex h-screen overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop collapsible sidebar */}
      {isSidebarOpen && (
        <aside className="hidden w-72 shrink-0 border-r border-zinc-200 md:block dark:border-zinc-800">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile drawer sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-zinc-200 dark:border-zinc-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main chat column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-900"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className="hidden rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 md:inline-flex dark:hover:bg-zinc-900"
              aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {isSidebarOpen ? (
                <PanelLeftClose className="h-5 w-5" />
              ) : (
                <PanelLeftOpen className="h-5 w-5" />
              )}
            </button>

            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={isStreaming}
              aria-label="Select AI model"
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            disabled={isStreaming}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 md:hidden dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </header>

        {/* Messages area */}
        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col space-y-6">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/15 text-indigo-500 dark:text-indigo-400">
                  <Bot className="h-7 w-7" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight">
                  What’s on your mind?
                </h1>
                <p className="mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                  A clear place to think, explore, and work things out. Start with a thought or pick a prompt below.
                </p>

                <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                  {SUGGESTIONS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void streamPrompt(prompt)}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-left text-xs font-medium text-zinc-700 transition hover:border-indigo-500/50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLastAssistant = !isUser && idx === messages.length - 1;
                const showLoadingDots = isLastAssistant && isStreaming && msg.content === "";
                const imageMatch = msg.content.match(/\[\[NEXUS_IMAGE:(data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)\]\]/);
                const assistantText = imageMatch ? msg.content.replace(imageMatch[0], "").trim() : msg.content;

                return (
                  <div
                    key={msg.id}
                    className={`flex w-full min-w-0 gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={
                        isUser
                          ? "w-fit max-w-[85%] shrink-0 rounded-2xl bg-indigo-600 px-4 py-3 text-sm text-white"
                          : "w-fit min-w-0 max-w-[85%] rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100"
                      }
                      style={isUser ? { minWidth: "min(240px, 85%)" } : undefined}
                    >
                      {showLoadingDots ? (
                        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Thinking...
                        </div>
                      ) : isUser ? (
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{msg.content}</p>
                      ) : (
                        <>
                          {assistantText && <MarkdownContent content={assistantText} />}
                          {imageMatch && (
                            <img
                              src={imageMatch[1]}
                              alt="AI generated image"
                              className="mt-2 h-auto max-h-[640px] w-full max-w-2xl rounded-xl border border-zinc-200 object-contain dark:border-zinc-700"
                            />
                          )}
                        </>
                      )}

                      {!showLoadingDots && msg.content.trim() && (
                        <div
                          className={`mt-2 flex justify-end border-t pt-2 ${isUser
                            ? "border-indigo-400/40"
                            : "border-zinc-200 dark:border-zinc-700"
                            }`}
                        >
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition ${isUser
                              ? "text-indigo-100 hover:bg-indigo-500 hover:text-white"
                              : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                              }`}
                            aria-label={`Copy ${isUser ? "your message" : "AI response"}`}
                            title={`Copy ${isUser ? "message" : "response"}`}
                          >
                            {copiedMessageId === msg.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-green-500" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {error && (
              <div
                role="alert"
                className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="ml-3 rounded p-1 hover:bg-red-500/20"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </main>

        {/* Bottom fixed composer */}
        <footer className="shrink-0 border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mx-auto max-w-3xl space-y-2">
            {(isStreaming || canRegenerate) && (
              <div className="flex justify-center">
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-100 px-3.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Stop generating
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-100 px-3.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Regenerate response
                  </button>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void streamPrompt(input);
              }}
              className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json"
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
                aria-label="Import a text file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
                title="Import text file"
                aria-label="Import text file"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 disabled:opacity-40 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void generateImage(input)}
                disabled={isStreaming || !input.trim()}
                title="Generate an image from your prompt"
                aria-label="Generate image"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-indigo-100 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-indigo-950 dark:hover:text-indigo-300"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message Nexus AI... (Enter to send, Shift+Enter for a new line)"
                disabled={isStreaming}
                className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-zinc-900 placeholder-zinc-400 outline-none disabled:opacity-60 dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={isStreaming || !voiceSupported}
                title={isListening ? "Stop voice typing" : "Start voice typing"}
                aria-label={isListening ? "Stop voice typing" : "Start voice typing"}
                aria-pressed={isListening}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${isListening ? "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-300" : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"}`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                disabled={isStreaming || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </footer>
      </div>
    </div>
  );
}
