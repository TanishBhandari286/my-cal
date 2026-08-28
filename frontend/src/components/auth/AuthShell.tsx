"use client";

import { useEffect, useState } from "react";
import { Sparkles, Shield, RefreshCw, Video, Users, TrendingUp, ArrowRight, CheckCircle2 } from "lucide-react";
import { CalendarMark } from "../../lib/logo";

const MONO = "'JetBrains Mono', 'Fira Code', monospace";
const GRADIENT = "linear-gradient(90deg, #818cf8, #34d399)";

const features = [
  { icon: Sparkles, title: "AI assistant", desc: "Schedule, edit, and manage events just by typing naturally — @mention a contact and it's found by exact name, not a guess.", accent: "#a5b4fc" },
  { icon: RefreshCw, title: "Two-way Google sync", desc: "Changes stay in sync both ways with your real Google Calendar, automatically, in the background.", accent: "#86efac" },
  { icon: Video, title: "Real Meet links", desc: "Every meeting with contacts gets a genuine Google Meet room, generated the moment it's created — not a placeholder.", accent: "#a5b4fc" },
  { icon: Users, title: "Contacts & auto-invites", desc: "Add someone once. Invites, reminders, updates, and cancellations are all handled and emailed for you.", accent: "#86efac" },
  { icon: TrendingUp, title: "Weekly AI recap", desc: "A warm, AI-written summary of your week lands in your inbox — what got done, what slipped, what's trending.", accent: "#a5b4fc" },
  { icon: Shield, title: "Bring your own key", desc: "Your OpenAI or DeepSeek key, your data. Nothing about your calendar routes through a third party you didn't choose.", accent: "#86efac" },
];

function GradientText({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={className} style={{ background: GRADIENT, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
      {children}
    </span>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-6"
      style={{
        fontFamily: MONO, fontSize: 11, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase",
        background: "rgba(129,140,248,0.12)", border: "1px solid rgba(129,140,248,0.35)", color: "#a5b4fc",
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#818cf8", boxShadow: "0 0 0 3px rgba(129,140,248,0.25)" }} />
      {children}
    </span>
  );
}

/** Decorative, true-to-product mockup — the app's own dark card chrome, mini
 * week grid, and real event-color palette, plus a small AI-assistant beat.
 * Not a real screenshot, but built from the same visual vocabulary as one. */
function ProductMockup() {
  const pills = [
    { color: "#6d83f0", top: 18, left: "8%", width: "36%", h: 34 },
    { color: "#e0607a", top: 60, left: "48%", width: "44%", h: 26 },
    { color: "#1fa87a", top: 96, left: "8%", width: "60%", h: 26 },
    { color: "#9868c9", top: 130, left: "20%", width: "38%", h: 34 },
  ];
  return (
    <div className="relative w-full max-w-md mx-auto lg:mx-0">
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: "#111214", border: "1px solid #232323", boxShadow: "0 30px 80px rgba(0,0,0,0.55)" }}
      >
        <div className="flex items-center gap-1.5 px-4 py-3" style={{ borderBottom: "1px solid #232323" }}>
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#f87171" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#fbbf24" }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#34d399" }} />
          <span className="ml-2" style={{ fontFamily: MONO, fontSize: 11, color: "#6b6b70" }}>cal.tanish.cloud</span>
        </div>
        <div className="relative p-5" style={{ height: 210 }}>
          <div className="absolute inset-0 grid grid-cols-5" style={{ top: 20, bottom: 0, left: 20, right: 20 }}>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} style={{ borderLeft: i === 0 ? "none" : "1px solid #1c1c1f" }} />
            ))}
          </div>
          {pills.map((p, i) => (
            <div
              key={i}
              className="absolute rounded-md"
              style={{ top: p.top, left: p.left, width: p.width, height: p.h, background: `${p.color}dd`, border: `1px solid ${p.color}` }}
            />
          ))}
        </div>
      </div>

      {/* Floating AI-assistant beat */}
      <div
        className="absolute -bottom-8 -right-4 sm:-right-8 w-56 rounded-xl p-3.5 animate-fade-in-scale"
        style={{ background: "#15161b", border: "1px solid #2a2c33", boxShadow: "0 20px 50px rgba(0,0,0,0.5)", animationDelay: "0.6s" }}
      >
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles size={12} style={{ color: "#818cf8" }} />
          <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase", color: "#7a7a7a" }}>AI Assistant</span>
        </div>
        <p className="text-xs mb-2.5" style={{ color: "#d4d4d8" }}>&ldquo;Set up a call with @Priya tomorrow at 3pm&rdquo;</p>
        <div className="flex items-center gap-1.5" style={{ color: "#86efac" }}>
          <CheckCircle2 size={13} />
          <span className="text-xs font-medium">Created &amp; invited</span>
        </div>
      </div>
    </div>
  );
}

function AmbientGlow() {
  return (
    <div className="fixed inset-0 -z-10" style={{ background: "#08080a" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(1100px 700px at 88% -5%, rgba(129,140,248,0.14), transparent 55%), radial-gradient(900px 600px at 4% 40%, rgba(52,211,153,0.07), transparent 55%)" }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%)",
        }}
      />
    </div>
  );
}

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="min-h-screen" style={{ color: "#ffffff" }}>
      <AmbientGlow />

      {/* ── Nav ── */}
      <nav className="sticky top-0 z-30 flex items-center justify-between px-6 lg:px-16 py-5" style={{ backdropFilter: "blur(12px)", background: "rgba(8,8,10,0.6)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-2.5">
          <CalendarMark size={30} />
          <GradientText className="font-display text-lg font-bold">Calendar</GradientText>
        </div>
        <a
          href="#signin"
          className="px-4 py-2 rounded-lg text-sm font-semibold transition-transform hover:-translate-y-px"
          style={{ background: GRADIENT, color: "#05060a" }}
        >
          Sign in
        </a>
      </nav>

      {/* ── Hero ── */}
      <section className="px-6 lg:px-16 pt-16 pb-20 lg:pt-24 lg:pb-28 max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
        <div className={mounted ? "animate-slide-left" : "opacity-0"}>
          <p style={{ fontFamily: MONO, fontSize: 13, color: "#6ee7b7", letterSpacing: 0.2 }} className="mb-6">
            <span style={{ color: "#818cf8" }}>tanish@devops</span>
            <span style={{ color: "#e5e7eb" }}>:~$</span> calendar --status
            <span className="animate-pulse-glow" style={{ display: "inline-block", width: 7, height: 14, background: "#818cf8", marginLeft: 4, verticalAlign: "-2px", borderRadius: 1 }} />
          </p>

          <Kicker>Personal Productivity OS</Kicker>

          <h1 className="font-display text-5xl lg:text-6xl font-bold leading-[1.08] mb-5 tracking-tight" style={{ textWrap: "balance" }}>
            Your time,
            <br />
            <GradientText>beautifully</GradientText>
            <br />
            organized.
          </h1>
          <p className="text-lg lg:text-xl leading-relaxed max-w-md mb-10" style={{ color: "#9a9aa2" }}>
            A personal calendar that thinks with you — powered by AI, synced with Google, built for focus.
          </p>

          <div id="signin" className="max-w-sm scroll-mt-24">
            <div
              className="rounded-2xl p-6"
              style={{ background: "#15161b", border: "1px solid #2a2c33", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}
            >
              <p className="text-sm font-semibold text-white mb-0.5">{title}</p>
              <p className="text-xs mb-5" style={{ color: "#8b8b92" }}>{subtitle}</p>
              {children}
            </div>
            {footer && (
              <p className="mt-4 text-center text-xs leading-relaxed" style={{ color: "#6b6b70" }}>
                {footer}
              </p>
            )}
          </div>
        </div>

        <div className={mounted ? "animate-fade-in" : "opacity-0"} style={{ animationDelay: "0.15s" }}>
          <ProductMockup />
        </div>
      </section>

      {/* ── Features ── */}
      <section className="px-6 lg:px-16 py-20 lg:py-28 max-w-7xl mx-auto" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="max-w-2xl mb-14">
          <p style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: "#818cf8" }} className="mb-3">
            Built in, not bolted on
          </p>
          <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-tight" style={{ textWrap: "balance" }}>
            Everything your calendar should already do
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(({ icon: Icon, title: t, desc, accent }) => (
            <div
              key={t}
              className="rounded-2xl p-6"
              style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                style={{ background: "rgba(255,255,255,0.045)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                <Icon size={18} style={{ color: accent }} />
              </div>
              <p className="text-base font-semibold text-white mb-1.5">{t}</p>
              <p className="text-sm leading-relaxed" style={{ color: "#8b8b92" }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Closing CTA ── */}
      <section className="px-6 lg:px-16 py-20 lg:py-28 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-tight mb-5" style={{ textWrap: "balance" }}>
          Ready to get <GradientText>organized</GradientText>?
        </h2>
        <p className="text-base mb-9" style={{ color: "#8b8b92" }}>Sign in with Google — takes about ten seconds.</p>
        <a
          href="#signin"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold transition-transform hover:-translate-y-px"
          style={{ background: GRADIENT, color: "#05060a" }}
        >
          Get started
          <ArrowRight size={16} />
        </a>
      </section>

      {/* ── Footer ── */}
      <footer className="px-6 lg:px-16 py-8 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <p style={{ fontFamily: MONO, fontSize: 12, color: "#6b6b70" }}>$ personal · local · private</p>
      </footer>
    </div>
  );
}
