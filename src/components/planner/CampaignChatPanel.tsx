"use client";

import { useState } from "react";
import { MessageSquare, Send, ShieldCheck, X } from "lucide-react";
import type { PendingChatAction } from "@/lib/services/chat-planner.service";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  pendingAction?: PendingChatAction | null;
  providerLabel?: string;
}

interface CampaignChatPanelProps {
  briefId: string | null;
  onBriefUpdated: (brief: unknown) => void;
  onClose: () => void;
}

export function CampaignChatPanel({
  briefId,
  onBriefUpdated,
  onClose,
}: CampaignChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: 'Describe a campaign in plain language (e.g. "Plan a webinar for the Online MBA on Jan 14 with $4,000") or type "approve plan", "generate assets", "approve assets", or "launch campaign". Approvals and launches always require confirmation.',
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendPayload(payload: {
    message?: string;
    confirmedAction?: PendingChatAction;
  }) {
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          briefId,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-err`,
            role: "assistant",
            text: data?.error?.message ?? "Command could not be completed.",
          },
        ]);
        return;
      }

      if (data.brief) {
        onBriefUpdated(data.brief);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-resp`,
          role: "assistant",
          text: data.reply,
          pendingAction: data.pendingAction ?? null,
          providerLabel: data.providerLabel,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-net`,
          role: "assistant",
          text: "Network error while processing command.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: "user", text: trimmed },
    ]);
    setInput("");
    await sendPayload({ message: trimmed });
  }

  return (
    <aside
      aria-label="Plain-language campaign assistant"
      className="flex h-[520px] flex-col rounded-lg border border-[#E0E5E2] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E0E5E2] px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#176B50]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#17221E]">
            Campaign Assistant
          </h2>
        </div>
        <button
          type="button"
          aria-label="Close assistant"
          onClick={onClose}
          className="rounded p-1 text-[#68736E] hover:bg-[#F7F8FA]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-md border p-3 ${
              m.role === "user"
                ? "ml-6 border-[#B7DFCE] bg-[#E6F2ED] text-[#17221E]"
                : "mr-4 border-[#E0E5E2] bg-[#F7F8FA] text-[#17221E]"
            }`}
          >
            <p className="leading-relaxed">{m.text}</p>
            {m.role === "assistant" && m.providerLabel ? (
              <p className="mt-1.5 text-[10px] font-medium text-[#68736E]">
                Source: {m.providerLabel}
              </p>
            ) : null}
            {m.pendingAction ? (
              <div className="mt-2.5 space-y-2 border-t border-[#E0E5E2] pt-2">
                <p className="text-[11px] font-medium text-[#68736E]">
                  {m.pendingAction.summary}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const action = m.pendingAction!;
                      setMessages((prev) =>
                        prev.map((item) =>
                          item.id === m.id
                            ? { ...item, pendingAction: null }
                            : item,
                        ),
                      );
                      void sendPayload({ confirmedAction: action });
                    }}
                    className="inline-flex items-center gap-1 rounded bg-[#176B50] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#125640] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setMessages((prev) =>
                        prev.map((item) =>
                          item.id === m.id
                            ? {
                                ...item,
                                pendingAction: null,
                                text: `${item.text} (Cancelled)`,
                              }
                            : item,
                        ),
                      )
                    }
                    className="rounded border border-[#E0E5E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#17221E] hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#E0E5E2] p-3"
      >
        <input
          type="text"
          aria-label="Campaign assistant prompt"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='e.g. "Plan a webinar for the Online MBA on Jan 14 with $4,000"'
          className="min-w-0 flex-1 rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send command"
          className="inline-flex items-center justify-center rounded-md bg-[#176B50] p-2 text-white hover:bg-[#125640] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
