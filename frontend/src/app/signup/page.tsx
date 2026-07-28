"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Eye, EyeOff } from "lucide-react";
import AuthShell from "../../components/auth/AuthShell";
import { signup } from "../../lib/auth";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [shake, setShake] = useState(false);

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 500);
    setLoading(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      fail("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      fail("Passwords don't match");
      return;
    }

    setLoading(true);
    try {
      await signup(email, password);
      router.push("/settings/api-key?onboarding=1");
    } catch (err) {
      fail(err instanceof Error ? err.message : "Could not create account");
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Set up your own personal calendar"
      footer={
        <>
          Already have an account? <Link href="/login" className="hover:underline" style={{ color: "var(--accent-cyan)" }}>Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={`space-y-5 ${shake ? "animate-shake" : ""}`}>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            autoFocus
            disabled={loading}
            placeholder="you@example.com"
            className="input-glass w-full px-4 py-3 text-sm disabled:opacity-50"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider" htmlFor="password">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
              placeholder="At least 8 characters"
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

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider" htmlFor="confirm-password">
            Confirm password
          </label>
          <input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            disabled={loading}
            placeholder="••••••••"
            className="input-glass w-full px-4 py-3 text-sm disabled:opacity-50"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl animate-fade-in"
            style={{ background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)" }}>
            <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: "var(--accent-red)" }} />
            <p className="text-sm" style={{ color: "var(--accent-red)" }}>{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !email || !password || !confirmPassword}
          className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
        >
          {loading
            ? <><Loader2 size={16} className="animate-spin" /> Creating account...</>
            : "Create account"
          }
        </button>
      </form>
    </AuthShell>
  );
}
