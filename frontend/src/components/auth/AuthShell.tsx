"use client";

import { useEffect, useState } from "react";
import { Sparkles, Shield, Zap } from "lucide-react";
import { CalendarMark } from "../../lib/logo";

const MONO = "'JetBrains Mono', 'Fira Code', monospace";
const GRADIENT = "linear-gradient(90deg, #818cf8, #34d399)";

const features = [
  { icon: Sparkles, label: "AI-Powered Scheduling", desc: "Natural language event creation", accent: "#a5b4fc" },
  { icon: Shield, label: "Bring Your Own Key", desc: "Your OpenAI key, your data", accent: "#86efac" },
  { icon: Zap, label: "Smart Notifications", desc: "15-min reminders, weekly recaps", accent: "#a5b4fc" },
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

/** Ambient near-black glow + dot-grid — the same background recipe as the email
 * banner and card shell, so the login screen reads as the same product. */
function AmbientGlow({ variant }: { variant: "panel" | "surface" }) {
  const glow = variant === "panel"
    ? "radial-gradient(900px 700px at 85% -10%, rgba(129,140,248,0.16), transparent 60%), radial-gradient(700px 550px at 8% 105%, rgba(52,211,153,0.09), transparent 65%), linear-gradient(135deg, #08080a 0%, #101114 55%, #131417 100%)"
    : "radial-gradient(700px 500px at 90% 0%, rgba(129,140,248,0.09), transparent 60%), radial-gradient(600px 420px at 0% 100%, rgba(52,211,153,0.05), transparent 65%), #08080a";
  return (
    <>
      <div className="absolute inset-0" style={{ background: glow }} />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 80% 80% at 50% 0%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 80% at 50% 0%, black, transparent 75%)",
        }}
      />
    </>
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
    <div className="min-h-screen flex overflow-hidden" style={{ background: "#08080a" }}>
      {/* ── Left Panel (desktop) ── */}
      <div className="hidden lg:flex flex-col justify-between w-[55%] relative overflow-hidden p-12">
        <AmbientGlow variant="panel" />

        <div className="login-orb animate-orb"
          style={{ width: 420, height: 420, top: "-120px", left: "-120px",
            background: "radial-gradient(circle, rgba(129,140,248,0.22) 0%, transparent 70%)" }} />
        <div className="login-orb animate-orb"
          style={{ width: 320, height: 320, bottom: "5%", right: "-60px", animationDelay: "3s",
            background: "radial-gradient(circle, rgba(52,211,153,0.16) 0%, transparent 70%)" }} />

        <div className={`relative z-10 ${mounted ? "animate-slide-left" : "opacity-0"}`}>
          <div className="flex items-center gap-3 mb-1">
            <div className="animate-pulse-glow rounded-xl">
              <CalendarMark size={44} />
            </div>
            <GradientText className="font-display text-2xl font-bold">Calendar</GradientText>
          </div>
          <p style={{ fontFamily: MONO, fontSize: 13, color: "#6ee7b7", letterSpacing: 0.2 }}>
            <span style={{ color: "#818cf8" }}>tanish@devops</span>
            <span style={{ color: "#e5e7eb" }}>:~$</span> calendar --status
            <span
              className="animate-pulse-glow"
              style={{ display: "inline-block", width: 7, height: 14, background: "#818cf8", marginLeft: 4, verticalAlign: "-2px", borderRadius: 1 }}
            />
          </p>
        </div>

        <div className={`relative z-10 ${mounted ? "animate-fade-in" : "opacity-0"}`}
          style={{ animationDelay: "0.2s" }}>
          <Kicker>Personal Productivity OS</Kicker>

          <h2 className="font-display text-6xl font-bold text-white leading-[1.08] mb-5 tracking-tight" style={{ textWrap: "balance" }}>
            Your time,
            <br />
            <GradientText>beautifully</GradientText>
            <br />
            organized.
          </h2>
          <p className="text-text-muted text-xl leading-relaxed max-w-md">
            A personal calendar that thinks with you — powered by AI, built for focus.
          </p>

          <div className="mt-12 space-y-5">
            {features.map(({ icon: Icon, label, desc, accent }, i) => (
              <div key={label}
                className={`flex items-center gap-4 ${mounted ? "animate-slide-left" : "opacity-0"}`}
                style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.045)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  <Icon size={19} style={{ color: accent }} />
                </div>
                <div>
                  <p className="text-base font-semibold text-text-primary">{label}</p>
                  <p className="text-sm text-text-dim">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`relative z-10 ${mounted ? "animate-fade-in" : "opacity-0"}`}
          style={{ animationDelay: "0.7s" }}>
          <p style={{ fontFamily: MONO, fontSize: 12, color: "#6b6b70" }}>$ personal · local · private</p>
        </div>
      </div>

      {/* ── Right Panel — always visible; gets the same ambient treatment on
           mobile as the desktop hero, so the login screen never looks flat ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative">
        <AmbientGlow variant="surface" />

        <div className="relative z-10 flex lg:hidden items-center gap-2 mb-8">
          <CalendarMark size={36} />
          <GradientText className="font-display text-xl font-bold">Calendar</GradientText>
        </div>

        <div className={`relative z-10 w-full max-w-md ${mounted ? "animate-fade-in-scale" : "opacity-0"}`}>
          <div
            className="rounded-3xl p-9"
            style={{
              background: "#15161b",
              border: "1px solid #2a2c33",
              boxShadow: "0 24px 60px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.02)",
            }}
          >
            <div className="mb-8">
              <h1 className="font-display text-4xl font-bold text-white mb-2.5 tracking-tight">{title}</h1>
              <p className="text-text-muted text-base leading-relaxed">{subtitle}</p>
            </div>

            {children}

            <div className="mt-8 flex items-center gap-3">
              <div className="flex-1 h-px" style={{ background: "#232323" }} />
              <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, letterSpacing: 2, color: "#6b6b70" }}>SECURED</span>
              <div className="flex-1 h-px" style={{ background: "#232323" }} />
            </div>

            {footer && (
              <p className="mt-6 text-center text-sm text-text-dim leading-relaxed">
                {footer}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
