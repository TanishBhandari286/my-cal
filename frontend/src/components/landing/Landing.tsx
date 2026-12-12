"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Lock, Mail, Play, Square } from "lucide-react";

import { LogoMark } from "../brand/Logo";

const INK = "#050506";
const CARD = "#0d0d0f";
const LINE = "#1c1c20";
const MUTED = "#8a8a94";
const AMBER = "#f2a93b";
const GREEN = "#4dcd7d";
const PURPLE = "#a382ff";
const BLUE = "#4a9eff";

const display = { fontFamily: "var(--font-bricolage), Avenir, sans-serif" } as const;

/** The product's landing page, shown after the dock icon is clicked. "Sign in" opens the sign-in card. */
export default function Landing({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div style={{ background: INK, color: "#e6e6e6" }} className="min-h-screen">
      <nav
        className="sticky top-0 z-20 flex items-center justify-between px-6 sm:px-10 h-16"
        style={{ background: "rgba(5,5,6,0.8)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", borderBottom: `1px solid ${LINE}` }}
      >
        <div className="flex items-center gap-2.5">
          <LogoMark size={28} />
          <span className="font-bold text-[15px]" style={display}>
            Tanish&apos;s Planner
          </span>
        </div>
        <PrimaryButton onClick={onSignIn} small>
          Sign in
        </PrimaryButton>
      </nav>

      {/* hero */}
      <header className="px-6 pt-20 sm:pt-28 text-center">
        <h1
          className="mx-auto font-extrabold leading-[0.98] tracking-[-0.035em]"
          style={{ ...display, fontSize: "clamp(46px, 8vw, 104px)", maxWidth: "11ch" }}
        >
          Plan the day. Then do it.
        </h1>
        <p className="mx-auto mt-6 text-[17px] sm:text-[19px] leading-relaxed" style={{ color: MUTED, maxWidth: "46ch" }}>
          Tasks, calendar and a focus timer on one timeline. When the day doesn&apos;t fit, an assistant tells you what to move.
        </p>
        <div className="mt-9 flex items-center justify-center gap-5 flex-wrap">
          <PrimaryButton onClick={onSignIn}>Sign in</PrimaryButton>
          <a href="#inside" className="text-[15px] font-semibold hover:text-white transition-colors" style={{ color: MUTED }}>
            See what&apos;s inside
          </a>
        </div>
        <div className="mt-16 sm:mt-20 mx-auto" style={{ width: "min(1060px, 100%)" }}>
          <ProductShot />
        </div>
      </header>

      {/* bento */}
      <section id="inside" className="px-6 sm:px-10 pt-32 pb-8 mx-auto" style={{ maxWidth: 1180 }}>
        <h2 className="font-extrabold leading-[1.02] tracking-[-0.03em] mb-12" style={{ ...display, fontSize: "clamp(34px, 5vw, 60px)", maxWidth: "16ch" }}>
          Everything a day needs, nothing it doesn&apos;t.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <Card span="md:col-span-4" title="One timeline for tasks and events" text="Tasks get a start time from the order you put them in. Events sit where they belong, and a zigzag line marks where your work day ends.">
            <TimelineVisual />
          </Card>
          <Card span="md:col-span-2" title="A focus timer that counts" text="Start on a task, stop when you're done. Actual time is saved next to what you planned.">
            <FocusVisual />
          </Card>
          <Card span="md:col-span-3" title="A board for the week" text="Seven day columns. Drag a task to a new day and its start time follows.">
            <BoardVisual />
          </Card>
          <Card span="md:col-span-3" title="An AI plan you approve" text="The numbers are computed, not guessed. The assistant suggests an order and what to defer, and you tick what to apply.">
            <PlanVisual />
          </Card>
          <Card span="md:col-span-2" title="Plan and review rituals" text="Pull tasks in each morning. Look back each week at what got done.">
            <BarsVisual />
          </Card>
          <Card span="md:col-span-2" title="A daily email" text="At 8:00 you get today's events and tasks, with overdue items first.">
            <MailVisual />
          </Card>
          <Card span="md:col-span-2" title="Yours alone" text="It runs on your own server behind a single login. No accounts, no tracking.">
            <PrivateVisual />
          </Card>
        </div>
      </section>

      {/* closing call */}
      <section className="px-6 pt-32 pb-28 text-center">
        <h2 className="mx-auto font-extrabold leading-[1] tracking-[-0.035em]" style={{ ...display, fontSize: "clamp(40px, 6.5vw, 84px)", maxWidth: "10ch" }}>
          Open your day.
        </h2>
        <div className="mt-9">
          <PrimaryButton onClick={onSignIn}>Sign in</PrimaryButton>
        </div>
      </section>

      <footer className="px-6 sm:px-10 py-8 flex items-center justify-between text-sm" style={{ borderTop: `1px solid ${LINE}`, color: "#5d5d66" }}>
        <span className="flex items-center gap-2">
          <LogoMark size={18} /> Tanish&apos;s Planner
        </span>
        <span>Built for one person.</span>
      </footer>
    </div>
  );
}

function PrimaryButton({ children, onClick, small }: { children: ReactNode; onClick: () => void; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`${small ? "h-9 px-4 text-sm" : "h-12 px-7 text-[16px]"} rounded-full font-bold transition-[filter,transform] hover:brightness-110 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2a93b]`}
      style={{ background: "linear-gradient(180deg,#ffbe4d,#f58a3a)", color: "#1a1208", boxShadow: "0 1px 0 rgba(255,255,255,0.4) inset, 0 8px 24px -8px rgba(245,138,58,0.55)" }}
    >
      {children}
    </button>
  );
}

function Card({ title, text, children, span }: { title: string; text: string; children: ReactNode; span: string }) {
  return (
    <div className={`${span} rounded-[22px] p-6 sm:p-7 flex flex-col`} style={{ background: CARD, border: `1px solid ${LINE}` }}>
      <div className="flex-1 min-h-[180px] flex items-center justify-center mb-6">{children}</div>
      <h3 className="text-[19px] font-bold leading-snug" style={display}>
        {title}
      </h3>
      <p className="mt-1.5 text-[15px] leading-relaxed" style={{ color: MUTED, maxWidth: "52ch" }}>
        {text}
      </p>
    </div>
  );
}

/* ── product shot: a Today view drawn in HTML, sized with container units ─────────────────────── */

const TASKS = [
  { t: "Study DSA", time: "13:45", tag: "work", est: "1:30", pri: true },
  { t: "Study Kubernetes", time: "15:15", tag: "work", est: "1:30" },
  { t: "Evening run", time: "17:45", tag: "health", est: "0:45" },
];

function ProductShot() {
  return (
    <div
      className="relative"
      style={{ borderRadius: 18, padding: 1, background: "linear-gradient(180deg,#3a3a42,#17171a 40%,#0e0e10)", boxShadow: "0 60px 120px -40px rgba(245,138,58,0.22), 0 30px 60px -30px #000" }}
    >
      <div className="overflow-hidden text-left" style={{ borderRadius: 17, background: "#08090a", containerType: "inline-size" }}>
        <div className="flex items-center gap-[0.7cqw]" style={{ height: "3.4cqw", padding: "0 1.4cqw", background: "#0d0d0f", borderBottom: `1px solid ${LINE}` }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <span key={c} className="rounded-full" style={{ width: "0.9cqw", height: "0.9cqw", background: c }} />
          ))}
        </div>
        <div className="flex" style={{ height: "42cqw" }}>
          <div style={{ width: "17cqw", padding: "1.6cqw 1.2cqw", borderRight: `1px solid ${LINE}`, fontSize: "1.25cqw" }}>
            {["Today", "This week", "Board", "Calendar", "Focus", "Backlog"].map((n, i) => (
              <div key={n} className="rounded-[0.4cqw] font-semibold" style={{ padding: "0.7cqw 0.9cqw", marginBottom: "0.2cqw", background: i === 0 ? "#212123" : "transparent", color: i === 0 ? "#e6e6e6" : "#8a8a94" }}>
                {n}
              </div>
            ))}
          </div>
          <div className="flex-1 min-w-0" style={{ padding: "2.2cqw 2.6cqw", background: "#131314" }}>
            <div className="font-bold" style={{ fontSize: "2.1cqw" }}>
              Saturday
            </div>
            <div className="font-medium" style={{ fontSize: "1.3cqw", marginBottom: "1.1cqw" }}>
              December 12
            </div>
            <div className="rounded-full overflow-hidden" style={{ height: "0.7cqw", background: "#212123", marginBottom: "1.4cqw" }}>
              <div style={{ width: "58%", height: "100%", background: GREEN }} />
            </div>
            {TASKS.map((x) => (
              <div key={x.t} className="flex items-center rounded-[0.3cqw]" style={{ height: "4cqw", padding: "0 1.2cqw", gap: "1.1cqw", background: "#212123", marginBottom: "0.4cqw", fontSize: "1.35cqw" }}>
                <span className="rounded-full flex-shrink-0" style={{ width: "1.7cqw", height: "1.7cqw", border: "1.5px solid #5d5d66" }} />
                <span className="flex-1 font-semibold truncate">{x.t}</span>
                {x.pri && (
                  <span className="rounded-full font-semibold" style={{ padding: "0.2cqw 0.9cqw", fontSize: "0.95cqw", background: "#3c3457", color: "#a382ff" }}>
                    Priority
                  </span>
                )}
                <span style={{ color: "#a0a0a0", fontSize: "1.2cqw" }}>
                  <b style={{ color: AMBER }}>#</b> {x.tag}
                </span>
                <span className="font-semibold rounded" style={{ padding: "0.2cqw 0.7cqw", fontSize: "0.95cqw", background: "#2a2a2d", color: "#a0a0a0" }}>
                  {x.est}
                </span>
              </div>
            ))}
          </div>
          <div className="relative hidden sm:block" style={{ width: "24cqw", borderLeft: `1px solid ${LINE}`, background: "#131314" }}>
            {[13, 14, 15, 16, 17, 18].map((h, i) => (
              <div key={h} className="absolute inset-x-0 flex items-start" style={{ top: `${3 + i * 6.4}cqw`, fontSize: "0.95cqw", color: "#5d5d66" }}>
                <span style={{ width: "4cqw", textAlign: "right", paddingRight: "0.6cqw", marginTop: "-0.5cqw" }}>{h}:00</span>
                <span className="flex-1" style={{ borderTop: "1px solid #1c1c20" }} />
              </div>
            ))}
            <Block top="3.2cqw" h="9.4cqw" label="Study DSA" />
            <Block top="12.8cqw" h="9.4cqw" label="Study Kubernetes" />
            <Block top="28cqw" h="4.6cqw" label="Evening run" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Block({ top, h, label }: { top: string; h: string; label: string }) {
  return (
    <div
      className="absolute font-semibold rounded-[0.4cqw]"
      style={{ left: "4.6cqw", right: "1cqw", top, height: h, padding: "0.5cqw 0.8cqw", fontSize: "1.05cqw", color: "#ffb74d", background: "rgba(242,169,59,0.2)", backgroundImage: "radial-gradient(rgba(242,169,59,0.3) 1px, transparent 1px)", backgroundSize: "6px 6px" }}
    >
      {label}
    </div>
  );
}

/* ── bento visuals ────────────────────────────────────────────────────────────────────────────── */

function TimelineVisual() {
  const rows = [
    { h: "13:00", w: "78%", c: AMBER, l: "Study DSA" },
    { h: "14:00", w: "58%", c: BLUE, l: "Team call" },
    { h: "15:00", w: "84%", c: AMBER, l: "Study Kubernetes" },
  ];
  return (
    <div className="w-full" style={{ maxWidth: 520 }}>
      {rows.map((r) => (
        <div key={r.h} className="flex items-center gap-3 h-11" style={{ borderTop: `1px solid ${LINE}` }}>
          <span className="w-11 text-xs font-semibold" style={{ color: "#5d5d66" }}>
            {r.h}
          </span>
          <div className="h-7 rounded-md px-3 flex items-center text-[13px] font-semibold" style={{ width: r.w, background: `${r.c}26`, color: r.c }}>
            {r.l}
          </div>
        </div>
      ))}
      <div className="h-3 my-1 opacity-60" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='6'%3E%3Cpath d='M0 3 L3 0 L9 6 L12 3' fill='none' stroke='%238a8a94' stroke-width='1'/%3E%3C/svg%3E\")", backgroundRepeat: "repeat-x", backgroundPosition: "left center" }} />
      <div className="flex items-center gap-3 h-9 text-xs" style={{ color: "#5d5d66" }}>
        <span className="w-11 font-semibold">17:00</span>
        End of work day
      </div>
    </div>
  );
}

function FocusVisual() {
  const [running, setRunning] = useState(false);
  const [sec, setSec] = useState(25 * 60);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSec((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [running]);
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return (
    <div className="text-center">
      <div className="font-bold tabular-nums leading-none" style={{ ...display, fontSize: 56, letterSpacing: "-0.02em" }} aria-live="off">
        {m}:{s}
      </div>
      <button
        onClick={() => setRunning((r) => !r)}
        aria-label={running ? "Stop the demo timer" : "Start the demo timer"}
        className="mt-5 h-9 px-5 rounded-md text-[12px] font-bold tracking-wide inline-flex items-center gap-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4dcd7d]"
        style={running ? { border: `1px solid ${GREEN}`, color: GREEN } : { background: GREEN, color: "#04140a" }}
      >
        {running ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
        {running ? "STOP" : "START"}
      </button>
    </div>
  );
}

function BoardVisual() {
  const cols = [
    { d: "Mon", n: 2 },
    { d: "Tue", n: 3 },
    { d: "Wed", n: 1 },
    { d: "Thu", n: 2 },
  ];
  return (
    <div className="grid grid-cols-4 gap-2 w-full" style={{ maxWidth: 420 }}>
      {cols.map((c, ci) => (
        <div key={c.d}>
          <div className="text-xs font-semibold mb-2" style={{ color: ci === 1 ? BLUE : "#8a8a94" }}>
            {c.d}
          </div>
          {Array.from({ length: c.n }).map((_, i) => (
            <div key={i} className="rounded-[4px] mb-1.5 px-2 py-2" style={{ background: "#212123", transform: ci === 1 && i === 1 ? "rotate(3deg) translateY(-4px)" : undefined, boxShadow: ci === 1 && i === 1 ? "0 10px 18px -6px #000" : undefined }}>
              <div className="h-1.5 rounded-full w-4/5" style={{ background: "#3a3a40" }} />
              <div className="h-1.5 rounded-full w-2/5 mt-1.5" style={{ background: "#2c2c31" }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function PlanVisual() {
  return (
    <div className="w-full rounded-[14px] p-4" style={{ background: "#151517", border: `1px solid ${LINE}`, maxWidth: 440 }}>
      <div className="flex items-center gap-2.5 flex-wrap">
        <span className="text-[11px] font-bold px-2 py-0.5 rounded" style={{ background: "rgba(255,92,92,0.14)", color: "#ff6b6b" }}>
          Overcommitted
        </span>
        <span className="text-xs" style={{ color: MUTED }}>
          6h 30m planned, 2h 49m free
        </span>
      </div>
      <p className="text-[13px] mt-3 leading-relaxed">The report is due today and takes the whole free window, so the rest moves to tomorrow.</p>
      {["Study DSA", "Gym"].map((t) => (
        <div key={t} className="flex items-center gap-2.5 mt-2.5 text-[13px]">
          <span className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0" style={{ background: PURPLE }}>
            <Check size={11} color="#120b2b" strokeWidth={3} />
          </span>
          Move {t} to tomorrow
        </div>
      ))}
    </div>
  );
}

function BarsVisual() {
  const v = [30, 55, 100, 20, 45, 80, 10];
  return (
    <div className="flex items-end gap-2.5 h-[110px]">
      {v.map((h, i) => (
        <div key={i} className="w-5 rounded-t-[4px]" style={{ height: `${h}%`, background: h > 60 ? GREEN : "#25502f", opacity: h > 60 ? 1 : 0.9 }} />
      ))}
    </div>
  );
}

function MailVisual() {
  return (
    <div className="w-full rounded-[12px] p-4" style={{ background: "#151517", border: `1px solid ${LINE}`, maxWidth: 260 }}>
      <div className="flex items-center gap-2 text-xs" style={{ color: MUTED }}>
        <Mail size={14} /> 08:00
      </div>
      <div className="font-bold text-[15px] mt-2">Your day, Saturday</div>
      <div className="mt-2 space-y-1.5 text-[13px]" style={{ color: "#c4c4cc" }}>
        <div>13:45 Study DSA</div>
        <div>15:15 Study Kubernetes</div>
        <div style={{ color: "#ff6b6b" }}>Overdue: Pay rent</div>
      </div>
    </div>
  );
}

function PrivateVisual() {
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "#151517", border: `1px solid ${LINE}` }}>
        <Lock size={24} color={AMBER} />
      </div>
      <div className="text-[13px] leading-snug" style={{ color: MUTED }}>
        One login
        <br />
        Your server
      </div>
    </div>
  );
}
