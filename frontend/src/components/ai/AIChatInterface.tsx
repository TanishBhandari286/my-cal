"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Sparkles, CheckCircle, Trash2, PenLine, User, Zap, Calendar, Clock, ArrowUp } from "lucide-react";
import { queryAI, type AIAction } from "../../lib/api";
import type { AIMessage } from "../../types";

/* ─── Suggestion chips ───────────────────────────────────────────────── */
const SUGGESTIONS = [
  { icon: Calendar, text: "What's on my calendar today?", color: "#6366f1" },
  { icon: Zap,      text: "Schedule a standup tomorrow at 10am", color: "#a78bfa" },
  { icon: Clock,    text: "How many hours in meetings this week?", color: "#22d3ee" },
  { icon: Calendar, text: "Move my next event 1 hour later", color: "#34d399" },
  { icon: Trash2,   text: "Delete my next event", color: "#f87171" },
  { icon: Calendar, text: "Show everything planned this month", color: "#fb923c" },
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
  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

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
        content: "Couldn't connect to the AI service. Make sure your OPENAI_API_KEY is set.",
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

  const isEmpty = messages.length === 0;

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-screen relative overflow-hidden"
      style={{ background: "#000" }}
    >
      {/* ── Ambient background blobs ── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute rounded-full animate-orb"
          style={{
            width: 600, height: 600,
            top: "-200px", left: "-150px",
            background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute rounded-full animate-orb"
          style={{
            width: 500, height: 500,
            bottom: "-100px", right: "-100px",
            background: "radial-gradient(circle, rgba(167,139,250,0.07) 0%, transparent 70%)",
            animationDelay: "3s",
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            width: 300, height: 300,
            top: "40%", left: "50%",
            transform: "translate(-50%,-50%)",
            background: "radial-gradient(circle, rgba(34,211,238,0.04) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* ── Header bar ── */}
      <div
        className="relative z-10 flex items-center justify-between px-6 py-4 flex-shrink-0"
        style={{ borderBottom: "1px solid #1a1a1a" }}
      >
        <div className="flex items-center gap-3">
          {/* Animated AI orb */}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 animate-pulse-glow"
            style={{
              background: "linear-gradient(135deg, #6366f1, #a78bfa)",
              boxShadow: "0 0 20px rgba(99,102,241,0.5)",
            }}
          >
            <Sparkles size={18} className="text-white" />
          </div>
          <div>
            <h1
              className="font-bold text-base"
              style={{ color: "#fff", fontFamily: "'Outfit', sans-serif", lineHeight: 1.2 }}
            >
              AI Assistant
            </h1>
            <p className="text-xs" style={{ color: "#555" }}>
              Reads &amp; manages your calendar
            </p>
          </div>
        </div>

        {/* Status pill */}
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
          style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)", color: "#34d399" }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" style={{ boxShadow: "0 0 6px #34d399" }} />
          Connected
        </div>
      </div>

      {/* ── Messages / Empty state ── */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-6">
        {isEmpty ? (
          /* ── EMPTY STATE ── */
          <div className="flex flex-col items-center justify-center h-full gap-8 max-w-2xl mx-auto text-center">
            {/* Big animated icon */}
            <div className="relative">
              <div
                className="w-24 h-24 rounded-3xl flex items-center justify-center"
                style={{
                  background: "linear-gradient(135deg, #6366f1 0%, #a78bfa 50%, #22d3ee 100%)",
                  backgroundSize: "200% 200%",
                  animation: "ai-gradient-shift 4s ease infinite",
                  boxShadow: "0 0 60px rgba(99,102,241,0.5), 0 0 120px rgba(99,102,241,0.2)",
                }}
              >
                <Sparkles size={40} className="text-white" />
              </div>
              {/* Floating ring */}
              <div
                className="absolute inset-0 rounded-3xl animate-spin-slow"
                style={{
                  border: "1px solid rgba(99,102,241,0.3)",
                  transform: "scale(1.3)",
                }}
              />
            </div>

            <div>
              <h2
                className="text-4xl font-bold mb-3 animate-ai-gradient"
                style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.5px" }}
              >
                Your Calendar AI
              </h2>
              <p className="text-base leading-relaxed" style={{ color: "#666", maxWidth: "380px", margin: "0 auto" }}>
                Ask anything. Create, update, or delete events — just by typing naturally.
              </p>
            </div>

            {/* Suggestion grid */}
            <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
              {SUGGESTIONS.map(({ icon: Icon, text, color }) => (
                <button
                  key={text}
                  onClick={() => send(text)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 group"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid #1f1f1f",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
                    (e.currentTarget as HTMLElement).style.borderColor = color + "44";
                    (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)";
                    (e.currentTarget as HTMLElement).style.borderColor = "#1f1f1f";
                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: color + "18" }}
                  >
                    <Icon size={15} style={{ color }} />
                  </div>
                  <span className="text-sm leading-tight" style={{ color: "#ccc" }}>{text}</span>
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
                <div
                  className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center mt-1"
                  style={
                    msg.role === "user"
                      ? { background: "#1f1f1f", border: "1px solid #2a2a2a" }
                      : {
                          background: "linear-gradient(135deg, #6366f1, #a78bfa)",
                          boxShadow: "0 0 12px rgba(99,102,241,0.4)",
                        }
                  }
                >
                  {msg.role === "user"
                    ? <User size={14} style={{ color: "#888" }} />
                    : <Sparkles size={13} className="text-white" />
                  }
                </div>

                <div className={`flex flex-col gap-2 max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                  {/* Bubble */}
                  <div
                    className="rounded-2xl px-4 py-3"
                    style={
                      msg.role === "user"
                        ? {
                            background: "#141414",
                            border: "1px solid #2a2a2a",
                            borderBottomRightRadius: "6px",
                            color: "#fff",
                          }
                        : {
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid #1f1f1f",
                            borderBottomLeftRadius: "6px",
                            color: "#e5e5e5",
                          }
                    }
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* Timestamp */}
                  <span className="text-xs px-1" style={{ color: "#444" }}>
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
                <div
                  className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center mt-1"
                  style={{
                    background: "linear-gradient(135deg, #6366f1, #a78bfa)",
                    boxShadow: "0 0 12px rgba(99,102,241,0.4)",
                  }}
                >
                  <Sparkles size={13} className="text-white" />
                </div>
                <div
                  className="rounded-2xl px-5 py-4"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid #1f1f1f",
                    borderBottomLeftRadius: "6px",
                  }}
                >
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
      <div
        className="relative z-10 px-4 pb-6 pt-3 flex-shrink-0"
        style={{ borderTop: "1px solid #111" }}
      >
        <div className="max-w-3xl mx-auto">
          <div
            className="ai-input-wrap relative flex items-end gap-3 rounded-2xl px-4 py-3 transition-all duration-200"
            style={{
              background: "#0d0d0d",
              border: "1px solid #222",
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask anything or give a command…"
              rows={1}
              className="ai-input flex-1 bg-transparent resize-none focus:outline-none"
              style={{
                color: "#fff",
                fontSize: "15px",
                lineHeight: "1.5",
                maxHeight: "140px",
                caretColor: "#6366f1",
              } as React.CSSProperties}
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
              className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200"
              style={
                input.trim() && !loading
                  ? {
                      background: "linear-gradient(135deg, #6366f1, #a78bfa)",
                      boxShadow: "0 4px 16px rgba(99,102,241,0.5)",
                      transform: "scale(1)",
                    }
                  : { background: "#1a1a1a", color: "#444" }
              }
              onMouseEnter={(e) => {
                if (input.trim() && !loading) {
                  (e.currentTarget as HTMLElement).style.transform = "scale(1.05)";
                  (e.currentTarget as HTMLElement).style.boxShadow = "0 6px 20px rgba(99,102,241,0.6)";
                }
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.transform = "scale(1)";
                (e.currentTarget as HTMLElement).style.boxShadow = input.trim() && !loading
                  ? "0 4px 16px rgba(99,102,241,0.5)"
                  : "none";
              }}
            >
              <ArrowUp size={16} style={{ color: input.trim() && !loading ? "#fff" : "#444" }} />
            </button>
          </div>

          {/* Footer hint */}
          <p
            className="text-center mt-3 text-xs"
            style={{ color: "#333" }}
          >
            <span style={{ color: "#555" }}>↵ Enter</span> to send &nbsp;·&nbsp;
            <span style={{ color: "#555" }}>Shift+Enter</span> for newline &nbsp;·&nbsp;
            AI can create, update &amp; delete events
          </p>
        </div>
      </div>
    </div>
  );
}
