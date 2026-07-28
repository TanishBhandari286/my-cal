"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Sparkles, CheckCircle, Trash2, PenLine, User, Zap, Calendar, Clock, ArrowUp, MessageSquarePlus } from "lucide-react";
import { queryAI, getChatHistory, clearChatHistory, type AIAction } from "../../lib/api";
import { cn } from "../../lib/utils";
import type { AIMessage } from "../../types";

/* ─── Suggestion chips ───────────────────────────────────────────────── */
const SUGGESTIONS = [
  { icon: Calendar, text: "What's on my calendar today?" },
  { icon: Zap,      text: "Schedule a standup tomorrow at 10am" },
  { icon: Clock,    text: "How many hours in meetings this week?" },
  { icon: Calendar, text: "Move my next event 1 hour later" },
  { icon: Trash2,   text: "Delete my next event" },
  { icon: Calendar, text: "Show everything planned this month" },
];

/* ─── Action badge ───────────────────────────────────────────────────── */
function ActionBadge({ action }: { action: AIAction }) {
  const cfg = {
    created: { icon: CheckCircle, label: "Created", bg: "rgba(52,211,153,0.1)",  border: "rgba(52,211,153,0.3)",  color: "#34d399" },
    updated: { icon: PenLine,     label: "Updated", bg: "rgba(99,102,241,0.1)",  border: "rgba(99,102,241,0.3)",  color: "#818cf8" },
    deleted: { icon: Trash2,      label: "Deleted", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.3)", color: "#f87171" },
  }[action.action as "created" | "updated" | "deleted"] ?? {
    icon: CheckCircle, label: action.action, bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.1)", color: "#888",
  };
  const Icon = cfg.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold animate-fade-in"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}
    >
      <Icon size={10} />
      {cfg.label}: <strong>{action.event_title ?? "event"}</strong>
    </span>
  );
}

/* ─── Types ──────────────────────────────────────────────────────────── */
interface ExtendedMessage extends AIMessage {
  actions?: AIAction[];
}

interface Props {
  onCalendarChange?: () => void;
}

/* ─── Main component ─────────────────────────────────────────────────── */
export default function AIChatInterface({ onCalendarChange }: Props) {
  const [messages, setMessages] = useState<ExtendedMessage[]>([]);
  const [input, setInput]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getChatHistory()
      .then((history) => {
        setMessages(history.map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at),
          actions: m.actions,
        })));
      })
      .catch(() => {})
      .finally(() => setHistoryLoaded(true));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const newChat = useCallback(async () => {
    if (loading) return;
    setMessages([]);
    try {
      await clearChatHistory();
    } catch {}
  }, [loading]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages(prev => [...prev, { role: "user", content: trimmed, timestamp: new Date() }]);
    setInput("");
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
    setLoading(true);

    try {
      const result = await queryAI(trimmed);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: result.answer,
        timestamp: new Date(),
        actions: result.actions,
      }]);
      if (result.actions?.length) onCalendarChange?.();
    } catch {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Couldn't connect to the AI service. Check your API key in Settings.",
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  }, [loading, onCalendarChange]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

  const isEmpty = historyLoaded && messages.length === 0;

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-screen relative overflow-hidden bg-black"
    >
      {/* ── Header bar ── */}
      <div className="relative z-10 flex items-center justify-between px-6 py-4 flex-shrink-0 border-b border-neutral-900">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-neutral-900 border border-neutral-800">
            <Sparkles size={16} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base text-white leading-tight">
              AI Assistant
            </h1>
            <p className="text-xs text-neutral-500">
              Reads &amp; manages your calendar
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              onClick={newChat}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 transition-colors"
            >
              <MessageSquarePlus size={13} />
              New chat
            </button>
          )}

          {/* Status pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Connected
          </div>
        </div>
      </div>

      {/* ── Messages / Empty state ── */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-6">
        {isEmpty ? (
          /* ── EMPTY STATE ── */
          <div className="flex flex-col items-center justify-center h-full gap-8 max-w-2xl mx-auto text-center">
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center bg-neutral-900 border border-neutral-800">
              <Sparkles size={32} className="text-white" />
            </div>

            <div>
              <h2 className="text-4xl font-bold mb-3 text-white tracking-tight">
                Your Calendar AI
              </h2>
              <p className="text-base leading-relaxed text-neutral-500 max-w-sm mx-auto">
                Ask anything. Create, update, or delete events — just by typing naturally.
              </p>
            </div>

            {/* Suggestion grid */}
            <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
              {SUGGESTIONS.map(({ icon: Icon, text }) => (
                <button
                  key={text}
                  onClick={() => send(text)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-left bg-neutral-900 border border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800/60 transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-neutral-800">
                    <Icon size={15} className="text-neutral-400" />
                  </div>
                  <span className="text-sm leading-tight text-neutral-300">{text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* ── MESSAGES ── */
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-3 animate-fade-in ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center mt-1 bg-neutral-900 border border-neutral-800">
                  {msg.role === "user"
                    ? <User size={14} className="text-neutral-400" />
                    : <Sparkles size={13} className="text-white" />
                  }
                </div>

                <div className={`flex flex-col gap-2 max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                  {/* Bubble */}
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-3 text-white",
                      msg.role === "user"
                        ? "bg-neutral-800 border border-neutral-700 rounded-br-md"
                        : "bg-neutral-900 border border-neutral-800 rounded-bl-md"
                    )}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* Timestamp */}
                  <span className="text-xs px-1 text-neutral-600">
                    {fmt(msg.timestamp)}
                  </span>

                  {/* Action badges */}
                  {msg.role === "assistant" && msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {msg.actions.map((a, j) => <ActionBadge key={j} action={a} />)}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Loading bubble */}
            {loading && (
              <div className="flex gap-3 animate-fade-in">
                <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center mt-1 bg-neutral-900 border border-neutral-800">
                  <Sparkles size={13} className="text-white" />
                </div>
                <div className="rounded-2xl rounded-bl-md px-5 py-4 bg-neutral-900 border border-neutral-800">
                  <span className="dot-pulse" />
                  <span className="dot-pulse" />
                  <span className="dot-pulse" />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* ── Input area ── */}
      <div className="relative z-10 px-4 pb-6 pt-3 flex-shrink-0 border-t border-neutral-900">
        <div className="max-w-3xl mx-auto">
          <div className="relative flex items-end gap-2 bg-neutral-900 rounded-xl border border-neutral-800 px-3 py-2 transition-colors focus-within:border-neutral-700">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask anything or give a command…"
              rows={1}
              className="flex-1 bg-transparent resize-none focus:outline-none text-white text-sm placeholder:text-neutral-500 py-2"
              style={{ maxHeight: "140px" }}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = "auto";
                el.style.height = Math.min(el.scrollHeight, 140) + "px";
              }}
            />

            {/* Send button */}
            <button
              onClick={() => send(input)}
              disabled={!input.trim() || loading}
              className={cn(
                "flex-shrink-0 w-8 h-8 mb-1 rounded-lg flex items-center justify-center border transition-colors",
                input.trim() && !loading
                  ? "bg-white border-white"
                  : "bg-transparent border-neutral-700"
              )}
            >
              <ArrowUp size={16} className={input.trim() && !loading ? "text-black" : "text-neutral-500"} />
            </button>
          </div>

          {/* Footer hint */}
          <p className="text-center mt-3 text-xs text-neutral-700">
            <span className="text-neutral-500">↵ Enter</span> to send &nbsp;·&nbsp;
            <span className="text-neutral-500">Shift+Enter</span> for newline &nbsp;·&nbsp;
            AI can create, update &amp; delete events
          </p>
        </div>
      </div>
    </div>
  );
}
