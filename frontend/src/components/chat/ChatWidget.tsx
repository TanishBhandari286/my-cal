"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, Send, Sparkles, X } from "lucide-react";

import { assistantChat, assistantStatus, sendInvite, type InviteDraft } from "../../lib/api";

type Msg =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; text: string; draft?: InviteDraft; state?: "open" | "sent" | "discarded" };

const KEY = "planner-chat";
const AMBER_GRADIENT = "linear-gradient(180deg,#ffbe4d,#f58a3a)";
const uid = () => Math.random().toString(36).slice(2);

const when = (d: InviteDraft) => {
  const s = new Date(d.start);
  const e = new Date(d.end);
  return `${format(s, "EEE, d MMM")} · ${format(s, "h:mm a")} to ${format(e, "h:mm a")} IST`;
};

/** A floating assistant on every screen: ask about the day, or have it draft a meeting invite. */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // keep the conversation while moving between pages and across reloads in this tab
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) setMsgs(JSON.parse(raw));
    } catch {}
    assistantStatus()
      .then((s) => setConfigured(s.configured))
      .catch(() => setConfigured(false));
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40)));
    } catch {}
  }, [msgs]);

  // the input grows with what you type (up to a limit) so earlier lines stay visible
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input, open]);

  useEffect(() => {
    if (open) {
      bottom.current?.scrollIntoView({ block: "end" });
      inputRef.current?.focus();
    }
  }, [open, msgs, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const update = (id: string, patch: Partial<Extract<Msg, { role: "assistant" }>>) =>
    setMsgs((prev) => prev.map((m) => (m.id === id && m.role === "assistant" ? { ...m, ...patch } : m)));

  const ask = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setError("");
    const next: Msg[] = [...msgs, { id: uid(), role: "user", text }];
    setMsgs(next);
    setBusy(true);
    try {
      const history = next.map((m) => ({ role: m.role, content: m.text }));
      const r = await assistantChat(history);
      setMsgs((prev) => [...prev, { id: uid(), role: "assistant", text: r.text, draft: r.draft, state: r.draft ? "open" : undefined }]);
    } catch (e) {
      setError(axios.isAxiosError(e) && typeof e.response?.data?.detail === "string" ? e.response.data.detail : "Couldn't reach the assistant. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open the assistant"
          title="Assistant"
          className="fixed z-[60] right-5 bottom-5 w-12 h-12 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2a93b]"
          style={{ background: AMBER_GRADIENT, color: "#1a1208", boxShadow: "0 8px 24px -6px rgba(245,138,58,0.55), 0 2px 6px rgba(0,0,0,0.5)" }}
        >
          <Sparkles size={20} />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Assistant"
          className="fixed z-[60] right-5 bottom-5 flex flex-col overflow-hidden"
          style={{
            width: "min(400px, calc(100vw - 24px))",
            height: "min(580px, calc(100vh - 40px))",
            background: "#131314",
            border: "1px solid #26262b",
            borderRadius: 14,
            boxShadow: "0 30px 80px -20px #000, 0 0 0 1px rgba(255,255,255,0.02)",
          }}
        >
          <div className="h-12 px-4 flex items-center justify-between flex-shrink-0" style={{ borderBottom: "1px solid #1f1f23" }}>
            <div className="flex items-center gap-2 text-[14px] font-bold text-text-primary">
              <Sparkles size={15} style={{ color: "#f2a93b" }} /> Assistant
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close the assistant" className="w-7 h-7 rounded flex items-center justify-center text-text-dim hover:text-text-primary hover:bg-white/5">
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
            {msgs.length === 0 && (
              <div className="text-[14px] leading-relaxed" style={{ color: "#8a8a94" }}>
                <p className="text-text-primary font-semibold mb-1.5">Ask about your day, or invite someone.</p>
                <p>Try: “Invite Nitish for learning Kubernetes networking tomorrow at 5pm”. I’ll draft the invitation and you review it before it goes out.</p>
              </div>
            )}
            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-[10px] px-3 py-2 text-[14px] text-text-primary whitespace-pre-wrap break-words" style={{ background: "#212123" }}>
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="text-[14px] leading-relaxed text-text-primary">
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  {m.draft && m.state !== "discarded" && (
                    <DraftCard
                      draft={m.draft}
                      sent={m.state === "sent"}
                      onDiscard={() => update(m.id, { state: "discarded" })}
                      onSent={(d) => {
                        update(m.id, { draft: d, state: "sent" });
                        setMsgs((prev) => [...prev, { id: uid(), role: "assistant", text: `Invite sent to ${d.contact_name}. It's on your calendar too.` }]);
                      }}
                      onEdit={(d) => update(m.id, { draft: d })}
                    />
                  )}
                  {m.state === "discarded" && <p className="mt-1.5 text-[13px]" style={{ color: "#7c7c7c" }}>Draft discarded.</p>}
                </div>
              )
            )}
            {busy && (
              <div className="flex items-center gap-2 text-[13px]" style={{ color: "#7c7c7c" }}>
                <Loader2 size={14} className="animate-spin" /> Thinking…
              </div>
            )}
            {error && (
              <p className="text-[13px]" style={{ color: "var(--accent-red)" }} role="alert">
                {error}
              </p>
            )}
            <div ref={bottom} />
          </div>

          <div className="p-3 flex-shrink-0" style={{ borderTop: "1px solid #1f1f23" }}>
            {configured === false && <p className="text-xs mb-2" style={{ color: "#7c7c7c" }}>The assistant isn’t configured on the server yet.</p>}
            <div className="flex items-end gap-2 rounded-[10px] px-3 py-2" style={{ background: "#1a1a1c", border: "1px solid #26262b" }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    ask();
                  }
                }}
                rows={1}
                placeholder="Describe a task or ask a question"
                aria-label="Message the assistant"
                className="flex-1 bg-transparent resize-none text-[14px] text-text-primary placeholder:text-[#5d5d66] focus:outline-none max-h-40 overflow-y-auto"
              />
              <button
                onClick={ask}
                disabled={!input.trim() || busy}
                aria-label="Send message"
                className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 disabled:opacity-35 transition-opacity"
                style={{ background: AMBER_GRADIENT, color: "#1a1208" }}
              >
                <Send size={13} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DraftCard({
  draft, sent, onEdit, onSent, onDiscard,
}: {
  draft: InviteDraft;
  sent: boolean;
  onEdit: (d: InviteDraft) => void;
  onSent: (d: InviteDraft) => void;
  onDiscard: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");

  const send = async () => {
    setSending(true);
    setErr("");
    try {
      await sendInvite(draft);
      onSent(draft);
    } catch (e) {
      setErr(axios.isAxiosError(e) && typeof e.response?.data?.detail === "string" ? e.response.data.detail : "Couldn't send the invite. Try again.");
    } finally {
      setSending(false);
    }
  };

  const field = "w-full bg-transparent text-[13px] text-text-primary focus:outline-none";
  return (
    <div className="mt-2.5 rounded-[10px] overflow-hidden" style={{ background: "#1a1a1c", border: "1px solid #26262b", opacity: sent ? 0.75 : 1 }}>
      <div className="px-3 py-2.5" style={{ borderBottom: "1px solid #232326" }}>
        <p className="text-[12px] font-semibold" style={{ color: "#8a8a94" }}>To</p>
        <p className="text-[13px] font-semibold">
          {draft.contact_name} <span style={{ color: "#7c7c7c", fontWeight: 500 }}>{draft.contact_email}</span>
        </p>
        <p className="text-[12px] mt-1" style={{ color: "#8a8a94" }}>{when(draft)}</p>
      </div>
      <div className="px-3 py-2" style={{ borderBottom: "1px solid #232326" }}>
        <label className="text-[12px] font-semibold block" style={{ color: "#8a8a94" }} htmlFor={`s-${draft.start}`}>Subject</label>
        <input id={`s-${draft.start}`} value={draft.subject} disabled={sent} onChange={(e) => onEdit({ ...draft, subject: e.target.value })} className={field} />
      </div>
      <div className="px-3 py-2">
        <label className="text-[12px] font-semibold block" style={{ color: "#8a8a94" }} htmlFor={`b-${draft.start}`}>Message</label>
        <textarea id={`b-${draft.start}`} value={draft.body} disabled={sent} onChange={(e) => onEdit({ ...draft, body: e.target.value })} rows={8} className={`${field} resize-none leading-relaxed`} />
      </div>
      <div className="px-3 py-2.5 flex items-center gap-2" style={{ borderTop: "1px solid #232326" }}>
        <span className="inline-block rounded-full px-3 py-1 text-[12px] font-bold" style={{ background: "#f2a93b", color: "#1a1208" }}>Join now</span>
        <span className="text-[11px] truncate" style={{ color: "#7c7c7c" }}>button added with your Meet link</span>
      </div>
      {!sent && (
        <div className="px-3 pb-3 pt-1 flex items-center gap-2">
          <button
            onClick={send}
            disabled={sending || !draft.subject.trim() || !draft.body.trim()}
            className="h-8 px-4 rounded-full text-[13px] font-bold flex items-center gap-1.5 disabled:opacity-50 hover:brightness-110 transition"
            style={{ background: AMBER_GRADIENT, color: "#1a1208" }}
          >
            {sending && <Loader2 size={13} className="animate-spin" />}
            {sending ? "Sending…" : "Send invite"}
          </button>
          <button onClick={onDiscard} disabled={sending} className="h-8 px-3 rounded-full text-[13px] font-semibold text-text-secondary hover:text-text-primary transition-colors">
            Discard
          </button>
        </div>
      )}
      {err && (
        <p className="px-3 pb-3 text-[12px]" style={{ color: "var(--accent-red)" }} role="alert">
          {err}
        </p>
      )}
    </div>
  );
}
