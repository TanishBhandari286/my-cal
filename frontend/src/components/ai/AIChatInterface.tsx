"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Sparkles, CheckCircle, Trash2, PenLine, User, Zap, Calendar, Clock, ArrowUp, MessageSquarePlus, AlertTriangle, XCircle } from "lucide-react";
import { queryAI, confirmAiAction, getChatHistory, clearChatHistory, getContacts, type AIAction } from "../../lib/api";
import { cn, avatarColor } from "../../lib/utils";
import type { AIMessage, Contact } from "../../types";

/* ─── @mention detection ─────────────────────────────────────────────────
 * Finds the "@query" run immediately before the cursor, if any — the "@" must
 * sit at the start of the message or right after whitespace (so it doesn't
 * fire mid-email-address), and nothing but non-whitespace may follow it up
 * to the cursor. */
function getActiveMention(text: string, cursor: number): { start: number; query: string } | null {
  const upToCursor = text.slice(0, cursor);
  const atIndex = upToCursor.lastIndexOf("@");
  if (atIndex === -1) return null;
  const query = upToCursor.slice(atIndex + 1);
  if (/\s/.test(query)) return null;
  const charBefore = atIndex > 0 ? upToCursor[atIndex - 1] : "";
  if (charBefore && !/\s/.test(charBefore)) return null;
  return { start: atIndex, query };
}

/* ─── Tagged-mention highlighting ────────────────────────────────────────
 * WhatsApp-style: once "@Full Name" matches a real contact, it's recolored
 * inline. A plain <textarea> can't style substrings, so we render a
 * scroll-synced overlay behind a transparent-text textarea (visible caret
 * only) and let the overlay show the colorized copy. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function useMentionRegex(contacts: Contact[]): RegExp | null {
  return useMemo(() => {
    const names = Array.from(new Set(contacts.map((c) => c.name).filter(Boolean)))
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp);
    if (names.length === 0) return null;
    return new RegExp(`(?<=^|\\s)@(?:${names.join("|")})(?=\\s|$)`, "g");
  }, [contacts]);
}

function renderHighlightedInput(text: string, regex: RegExp | null): React.ReactNode {
  if (!text) return null;
  if (!regex) return text;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  regex.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text))) {
    if (m.index > lastIndex) nodes.push(text.slice(lastIndex, m.index));
    nodes.push(
      <span key={key++} className="font-semibold" style={{ color: "#818cf8" }}>
        {m[0]}
      </span>
    );
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  // pre-wrap collapses a trailing newline's empty final line — pad it so the
  // overlay's height keeps matching the textarea's.
  if (text.endsWith("\n")) nodes.push("​");
  return nodes;
}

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
    created:   { icon: CheckCircle,    label: "Created",   bg: "rgba(52,211,153,0.1)",  border: "rgba(52,211,153,0.3)",  color: "#34d399" },
    updated:   { icon: PenLine,        label: "Updated",   bg: "rgba(129,140,248,0.1)",  border: "rgba(129,140,248,0.3)",  color: "#818cf8" },
    deleted:   { icon: Trash2,         label: "Deleted",   bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.3)", color: "#f87171" },
    cancelled: { icon: XCircle,        label: "Cancelled", bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.12)", color: "#9ca3af" },
    failed:    { icon: AlertTriangle,  label: "Failed",    bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)", color: "#f87171" },
  }[action.action as "created" | "updated" | "deleted" | "cancelled" | "failed"] ?? {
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

/* ─── Confirm-required card (destructive AI actions need a click) ──────── */
function ConfirmActionCard({
  action, pending, onConfirm, onCancel,
}: {
  action: AIAction;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const destructive = action.tool_name === "delete_event";
  const accent = destructive ? "#f87171" : "#818cf8";
  return (
    <div
      className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs animate-fade-in"
      style={{ background: destructive ? "rgba(248,113,113,0.08)" : "rgba(129,140,248,0.08)", border: `1px solid ${destructive ? "rgba(248,113,113,0.3)" : "rgba(129,140,248,0.3)"}` }}
    >
      <AlertTriangle size={13} style={{ color: accent, flexShrink: 0 }} />
      <span className="text-neutral-200">{action.message}</span>
      <div className="flex items-center gap-1.5 ml-1 flex-shrink-0">
        <button
          onClick={onConfirm}
          disabled={pending}
          className="px-2.5 py-1 rounded-lg font-semibold disabled:opacity-50 transition-opacity"
          style={{ background: accent, color: "#05060a" }}
        >
          {pending ? "Working…" : "Confirm"}
        </button>
        <button
          onClick={onCancel}
          disabled={pending}
          className="px-2.5 py-1 rounded-lg font-semibold text-neutral-400 hover:text-white disabled:opacity-50 transition-colors"
          style={{ border: "1px solid rgba(255,255,255,0.12)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─── @mention dropdown ──────────────────────────────────────────────── */
function MentionDropdown({
  results, activeIndex, onHover, onSelect,
}: {
  results: Contact[];
  activeIndex: number;
  onHover: (i: number) => void;
  onSelect: (c: Contact) => void;
}) {
  return (
    <div
      className="absolute left-0 right-0 bottom-full mb-2 rounded-xl border border-neutral-800 bg-neutral-900 shadow-2xl overflow-hidden animate-fade-in z-20"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
        Mention a contact
      </div>
      <div className="max-h-56 overflow-y-auto py-1">
        {results.map((c, idx) => (
          <button
            key={c.id}
            onClick={() => onSelect(c)}
            onMouseEnter={() => onHover(idx)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2 text-left transition-colors",
              idx === activeIndex ? "bg-neutral-800" : "hover:bg-neutral-800/60"
            )}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white"
              style={{ background: avatarColor(c.name) }}
            >
              {c.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white truncate">{c.name}</p>
              <p className="text-xs text-neutral-500 truncate">{c.email}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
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
  const [resolvedActions, setResolvedActions] = useState<Record<string, AIAction>>({});
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mentionRegex = useMentionRegex(contacts);

  const mentionResults = mention
    ? contacts.filter(c => c.name.toLowerCase().includes(mention.query.toLowerCase())).slice(0, 6)
    : [];

  useEffect(() => {
    setMentionIndex(0);
  }, [mention?.query]);

  useEffect(() => {
    getContacts().then(setContacts).catch(() => {});
  }, []);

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
    setMention(null);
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

  const handleConfirm = useCallback(async (key: string, action: AIAction) => {
    if (!action.tool_name || !action.tool_args) return;
    setConfirmingKey(key);
    try {
      const result = await confirmAiAction(action.tool_name, action.tool_args);
      setResolvedActions(prev => ({ ...prev, [key]: result.actions[0] ?? { action: "failed", message: "No response" } }));
      onCalendarChange?.();
    } catch {
      setResolvedActions(prev => ({ ...prev, [key]: { action: "failed", message: "Could not complete the action" } }));
    } finally {
      setConfirmingKey(null);
    }
  }, [onCalendarChange]);

  const handleCancel = useCallback((key: string) => {
    setResolvedActions(prev => ({ ...prev, [key]: { action: "cancelled", message: "Cancelled" } }));
  }, []);

  const insertMention = useCallback((contact: Contact) => {
    if (!mention) return;
    const cursor = inputRef.current?.selectionStart ?? input.length;
    const before = input.slice(0, mention.start);
    const after = input.slice(cursor);
    // Only add a trailing space when the text after the cursor doesn't already
    // start with one — mentioning someone mid-sentence shouldn't double it up.
    const insertText = `@${contact.name}${after.length === 0 || !/^\s/.test(after) ? " " : ""}`;
    const newValue = before + insertText + after;
    const newCursor = before.length + insertText.length;

    setInput(newValue);
    setMention(null);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.selectionStart = el.selectionEnd = newCursor;
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 140) + "px";
    });
  }, [input, mention]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInput(value);
    setMention(getActiveMention(value, e.target.selectionStart));
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mention && mentionResults.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex(i => (i + 1) % mentionResults.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex(i => (i - 1 + mentionResults.length) % mentionResults.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(mentionResults[mentionIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMention(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

  const isEmpty = historyLoaded && messages.length === 0;

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-full relative overflow-hidden bg-black"
    >
      {/* ── Header bar ── */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0 border-b border-neutral-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-neutral-900 border border-neutral-800">
            <Sparkles size={16} className="text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-base text-white leading-tight truncate">
              AI Assistant
            </h1>
            <p className="text-xs text-neutral-500 hidden sm:block">
              Reads &amp; manages your calendar
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {messages.length > 0 && (
            <button
              onClick={newChat}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 transition-colors"
            >
              <MessageSquarePlus size={13} />
              <span className="hidden sm:inline">New chat</span>
            </button>
          )}

          {/* Status pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-400">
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
                      {msg.actions.map((a, j) => {
                        const key = `${i}-${j}`;
                        const resolved = resolvedActions[key];
                        if (a.action === "confirm_required" && !resolved) {
                          return (
                            <ConfirmActionCard
                              key={j}
                              action={a}
                              pending={confirmingKey === key}
                              onConfirm={() => handleConfirm(key, a)}
                              onCancel={() => handleCancel(key)}
                            />
                          );
                        }
                        return <ActionBadge key={j} action={resolved ?? a} />;
                      })}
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
            {mention && mentionResults.length > 0 && (
              <MentionDropdown
                results={mentionResults}
                activeIndex={mentionIndex}
                onHover={setMentionIndex}
                onSelect={insertMention}
              />
            )}
            <div className="relative flex-1 min-w-0">
              {/* Colorized copy, rendered behind the (text-transparent) textarea */}
              <div
                ref={overlayRef}
                aria-hidden
                className="absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-sm py-2 pointer-events-none text-white"
              >
                {renderHighlightedInput(input, mentionRegex)}
                {/* keeps trailing-space/empty lines from collapsing the box */}
                {input.endsWith("\n") || input === "" ? " " : ""}
              </div>
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKey}
                onScroll={(e) => {
                  if (overlayRef.current) overlayRef.current.scrollTop = e.currentTarget.scrollTop;
                }}
                placeholder="Ask anything, or type @ to mention a contact…"
                rows={1}
                className="relative w-full bg-transparent resize-none focus:outline-none text-transparent caret-white text-sm placeholder:text-neutral-500 py-2"
                style={{ maxHeight: "140px" }}
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.style.height = "auto";
                  el.style.height = Math.min(el.scrollHeight, 140) + "px";
                  if (overlayRef.current) overlayRef.current.scrollTop = el.scrollTop;
                }}
              />
            </div>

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
            <span className="text-neutral-500">@</span> to mention a contact
          </p>
        </div>
      </div>
    </div>
  );
}
