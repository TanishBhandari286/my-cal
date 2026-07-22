"use client";

import { useState, FormEvent, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, Eye, EyeOff, Sparkles, Shield, Zap } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const features = [
  { icon: Sparkles, label: "AI-Powered Scheduling", desc: "Natural language event creation" },
  { icon: Shield, label: "Private & Secure", desc: "Your data, your calendar" },
  { icon: Zap, label: "Smart Notifications", desc: "15-min reminders, digest emails" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [shake, setShake] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });

      if (res.status === 429) {
        setError("Too many attempts — wait a minute");
        setShake(true);
        setTimeout(() => setShake(false), 500);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setError("Invalid username or password");
        setShake(true);
        setTimeout(() => setShake(false), 500);
        setLoading(false);
        return;
      }

      router.push("/calendar");
    } catch {
      setError("Connection failed — is the backend running?");
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden" style={{ background: "var(--bg-base)" }}>
      {/* ── Left Panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-[55%] relative overflow-hidden p-12"
        style={{ background: "linear-gradient(135deg, #0d0e1a 0%, #12132a 50%, #1a1d3b 100%)" }}>

        {/* Animated orbs */}
        <div className="login-orb animate-orb"
          style={{ width: 400, height: 400, top: "-100px", left: "-100px",
            background: "radial-gradient(circle, rgba(99,102,241,0.25) 0%, transparent 70%)" }} />
        <div className="login-orb animate-orb"
          style={{ width: 300, height: 300, bottom: "10%", right: "-50px", animationDelay: "3s",
            background: "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%)" }} />
        <div className="login-orb animate-orb"
          style={{ width: 200, height: 200, top: "40%", right: "20%", animationDelay: "1.5s",
            background: "radial-gradient(circle, rgba(34,211,238,0.1) 0%, transparent 70%)" }} />

        {/* Grid overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
          backgroundSize: "40px 40px"
        }} />

        {/* Logo */}
        <div className={`relative z-10 ${mounted ? "animate-slide-left" : "opacity-0"}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center animate-pulse-glow"
              style={{ background: "var(--gradient-primary)" }}>
              <Calendar size={20} className="text-white" />
            </div>
            <div>
              <span className="font-display text-xl font-bold text-white">Tanish</span>
              <span className="font-display text-xl font-bold gradient-text">'s Calendar</span>
            </div>
          </div>
        </div>

        {/* Hero content */}
        <div className={`relative z-10 ${mounted ? "animate-fade-in" : "opacity-0"}`}
          style={{ animationDelay: "0.2s" }}>
          <h2 className="font-display text-5xl font-bold text-white leading-tight mb-4">
            Your time,
            <br />
            <span className="gradient-text">beautifully</span>
            <br />
            organized.
          </h2>
          <p className="text-text-muted text-lg leading-relaxed max-w-sm">
            A personal calendar that thinks with you — powered by AI, built for focus.
          </p>

          {/* Feature list */}
          <div className="mt-10 space-y-4">
            {features.map(({ icon: Icon, label, desc }, i) => (
              <div key={label}
                className={`flex items-center gap-4 ${mounted ? "animate-slide-left" : "opacity-0"}`}
                style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
                  <Icon size={16} style={{ color: "var(--accent-cyan)" }} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{label}</p>
                  <p className="text-xs text-text-muted">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom tagline */}
        <div className={`relative z-10 ${mounted ? "animate-fade-in" : "opacity-0"}`}
          style={{ animationDelay: "0.7s" }}>
          <p className="text-xs text-text-dim">Personal · Local · Private</p>
        </div>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative"
        style={{ background: "var(--bg-surface)" }}>

        {/* Mobile logo */}
        <div className="flex lg:hidden items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "var(--gradient-primary)" }}>
            <Calendar size={16} className="text-white" />
          </div>
          <span className="font-display text-lg font-bold text-white">Tanish&apos;s Calendar</span>
        </div>

        <div className={`w-full max-w-sm ${mounted ? "animate-fade-in-scale" : "opacity-0"}`}>
          {/* Header */}
          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold text-white mb-2">Welcome back</h1>
            <p className="text-text-muted text-sm">Sign in to your personal calendar</p>
          </div>

          {/* Form card */}
          <form onSubmit={handleSubmit} className={`space-y-5 ${shake ? "animate-shake" : ""}`}>

            {/* Username */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider"
                htmlFor="username">
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                disabled={loading}
                placeholder="your username"
                className="input-glass w-full px-4 py-3 text-sm disabled:opacity-50"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider"
                htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={loading}
                  placeholder="••••••••"
                  className="input-glass w-full px-4 py-3 pr-11 text-sm disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-dim hover:text-text-muted transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 px-4 py-3 rounded-xl animate-fade-in"
                style={{ background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)" }}>
                <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                  style={{ background: "var(--accent-red)" }} />
                <p className="text-sm" style={{ color: "var(--accent-red)" }}>{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading || !username || !password}
              className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
            >
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Signing in...</>
                : "Sign In"
              }
            </button>
          </form>

          {/* Divider */}
          <div className="mt-8 flex items-center gap-3">
            <div className="flex-1 h-px" style={{ background: "var(--border-subtle)" }} />
            <span className="text-xs text-text-dim">SECURED</span>
            <div className="flex-1 h-px" style={{ background: "var(--border-subtle)" }} />
          </div>

          <p className="mt-6 text-center text-xs text-text-dim leading-relaxed">
            This is a private calendar.
            <br />Contact the owner if you need access.
          </p>
        </div>
      </div>
    </div>
  );
}
