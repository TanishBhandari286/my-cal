"use client";

import { useEffect, useState } from "react";
import { Sparkles, Shield, Zap } from "lucide-react";
import { CalendarMark } from "../../lib/logo";

const features = [
  { icon: Sparkles, label: "AI-Powered Scheduling", desc: "Natural language event creation" },
  { icon: Shield, label: "Bring Your Own Key", desc: "Your OpenAI key, your data" },
  { icon: Zap, label: "Smart Notifications", desc: "15-min reminders, weekly recaps" },
];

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
    <div className="min-h-screen flex overflow-hidden" style={{ background: "var(--bg-base)" }}>
      {/* ── Left Panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-[55%] relative overflow-hidden p-12"
        style={{ background: "linear-gradient(135deg, #0d0e1a 0%, #12132a 50%, #1a1d3b 100%)" }}>

        <div className="login-orb animate-orb"
          style={{ width: 400, height: 400, top: "-100px", left: "-100px",
            background: "radial-gradient(circle, rgba(99,102,241,0.25) 0%, transparent 70%)" }} />
        <div className="login-orb animate-orb"
          style={{ width: 300, height: 300, bottom: "10%", right: "-50px", animationDelay: "3s",
            background: "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%)" }} />
        <div className="login-orb animate-orb"
          style={{ width: 200, height: 200, top: "40%", right: "20%", animationDelay: "1.5s",
            background: "radial-gradient(circle, rgba(34,211,238,0.1) 0%, transparent 70%)" }} />

        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
          backgroundSize: "40px 40px"
        }} />

        <div className={`relative z-10 ${mounted ? "animate-slide-left" : "opacity-0"}`}>
          <div className="flex items-center gap-3">
            <div className="animate-pulse-glow rounded-xl">
              <CalendarMark size={48} />
            </div>
            <div>
              <span className="font-display text-2xl font-bold text-white">Tanish</span>
              <span className="font-display text-2xl font-bold gradient-text">'s Calendar</span>
            </div>
          </div>
        </div>

        <div className={`relative z-10 ${mounted ? "animate-fade-in" : "opacity-0"}`}
          style={{ animationDelay: "0.2s" }}>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-6"
            style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.35)", color: "var(--accent-cyan)" }}>
            <Sparkles size={12} />
            Personal Productivity OS
          </span>

          <h2 className="font-display text-6xl font-bold text-white leading-[1.08] mb-5 tracking-tight">
            Your time,
            <br />
            <span className="gradient-text">beautifully</span>
            <br />
            organized.
          </h2>
          <p className="text-text-muted text-xl leading-relaxed max-w-md">
            A personal calendar that thinks with you — powered by AI, built for focus.
          </p>

          <div className="mt-12 space-y-5">
            {features.map(({ icon: Icon, label, desc }, i) => (
              <div key={label}
                className={`flex items-center gap-4 ${mounted ? "animate-slide-left" : "opacity-0"}`}
                style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
                  <Icon size={19} style={{ color: "var(--accent-cyan)" }} />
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
          <p className="text-sm text-text-dim">Personal · Local · Private</p>
        </div>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative"
        style={{ background: "var(--bg-surface)" }}>

        <div className="flex lg:hidden items-center gap-2 mb-8">
          <CalendarMark size={36} />
          <span className="font-display text-xl font-bold text-white">Tanish&apos;s Calendar</span>
        </div>

        <div className={`w-full max-w-md ${mounted ? "animate-fade-in-scale" : "opacity-0"}`}>
          <div
            className="rounded-3xl p-9"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-subtle)",
              boxShadow: "var(--modal)",
            }}
          >
            <div className="mb-8">
              <h1 className="font-display text-4xl font-bold text-white mb-2.5 tracking-tight">{title}</h1>
              <p className="text-text-muted text-base leading-relaxed">{subtitle}</p>
            </div>

            {children}

            <div className="mt-8 flex items-center gap-3">
              <div className="flex-1 h-px" style={{ background: "var(--border-subtle)" }} />
              <span className="text-xs font-medium tracking-widest text-text-dim">SECURED</span>
              <div className="flex-1 h-px" style={{ background: "var(--border-subtle)" }} />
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
