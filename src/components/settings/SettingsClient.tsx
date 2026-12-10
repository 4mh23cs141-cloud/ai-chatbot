"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Moon, Save, Sun, Trash2 } from "lucide-react";
import { AVAILABLE_MODELS } from "@/lib/validations";

type SettingsClientProps = {
  initialSettings: {
    theme: string;
    model: string;
    customInstructions: string | null;
  };
};

export function SettingsClient({ initialSettings }: SettingsClientProps) {
  const [theme, setTheme] = useState<"light" | "dark">(
    initialSettings.theme === "light" ? "light" : "dark"
  );
  const [model, setModel] = useState(initialSettings.model);
  const [customInstructions, setCustomInstructions] = useState(
    initialSettings.customInstructions ?? ""
  );
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearMessage, setClearMessage] = useState<string | null>(null);

  function handleThemeChange(nextTheme: "light" | "dark") {
    setTheme(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme,
          model,
          customInstructions: customInstructions.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "error", text: data.error ?? "Failed to save settings" });
        return;
      }
      setStatus({ type: "success", text: "Settings saved successfully." });
    } catch {
      setStatus({ type: "error", text: "Network error while saving settings." });
    } finally {
      setSaving(false);
    }
  }

  async function handleClearAllChats() {
    setClearing(true);
    setClearMessage(null);
    try {
      const res = await fetch("/api/conversations", { method: "DELETE" });
      if (res.ok) {
        setConfirmClear(false);
        setClearMessage("All chats have been deleted.");
      }
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-8 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Chat
          </Link>
          <Link
            href="/profile"
            className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Profile
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Customize appearance, default Gemini model, and AI behavior.
          </p>
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/50"
        >
          {status && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-sm ${
                status.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300"
              }`}
            >
              {status.text}
            </div>
          )}

          {/* Theme */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Theme</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleThemeChange("light")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                  theme === "light"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                }`}
              >
                <Sun className="h-4 w-4" />
                Light
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange("dark")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                  theme === "dark"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark
              </button>
            </div>
          </div>

          {/* Model selector */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Default Model</label>
            <div className="space-y-2">
              {AVAILABLE_MODELS.map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                    model === m.id
                      ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                  }`}
                >
                  <input
                    type="radio"
                    name="model"
                    value={m.id}
                    checked={model === m.id}
                    onChange={() => setModel(m.id)}
                    className="mt-1 accent-indigo-600"
                  />
                  <div>
                    <p className="text-sm font-medium">{m.label}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{m.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Custom instructions */}
          <div className="space-y-2">
            <label htmlFor="custom-instructions" className="block text-sm font-medium">
              Custom Instructions
            </label>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              How should the AI respond? (e.g., &ldquo;Be concise and include TypeScript examples.&rdquo;)
            </p>
            <textarea
              id="custom-instructions"
              rows={4}
              maxLength={2000}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Write instructions that apply to all your conversations..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Settings
          </button>
        </form>

        {/* Clear all chats */}
        <div className="space-y-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <h2 className="font-semibold text-red-600 dark:text-red-400">Clear All Chats</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Remove every conversation and message from your account.
          </p>

          {clearMessage && (
            <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
              {clearMessage}
            </p>
          )}

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              Clear All Chats
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearAllChats()}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
              >
                {clearing && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
