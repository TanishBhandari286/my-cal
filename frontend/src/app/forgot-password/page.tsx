"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import AuthShell from "../../components/auth/AuthShell";
import { forgotPassword } from "../../lib/auth";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await forgotPassword(email);
    setSent(true);
    setLoading(false);
  };

  if (sent) {
    return (
      <AuthShell title="Check your email" subtitle="If that address is registered, a code is on its way">
        <div className="space-y-6 text-center">
          <div className="flex justify-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
              <MailCheck size={24} style={{ color: "var(--accent-cyan)" }} />
            </div>
          </div>
          <p className="text-sm text-text-muted">
            We sent a 6-digit code to <span className="text-text-primary">{email}</span>. It expires in 15 minutes.
          </p>
          <button
            onClick={() => router.push(`/reset-password?email=${encodeURIComponent(email)}`)}
            className="btn-primary w-full py-3.5 text-sm"
          >
            I have my code
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot password?"
      subtitle="We'll email you a code to reset it"
      footer={
        <>
          Remembered it? <Link href="/login" className="hover:underline" style={{ color: "var(--accent-cyan)" }}>Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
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

        <button
          type="submit"
          disabled={loading || !email}
          className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
        >
          {loading
            ? <><Loader2 size={16} className="animate-spin" /> Sending...</>
            : "Send reset code"
          }
        </button>
      </form>
    </AuthShell>
  );
}
