"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthShell from "../../components/auth/AuthShell";
import { googleLoginUrl } from "../../lib/auth";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.8 1.1 8 3l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.5-2.1 14.3-5.6l-6.6-5.6C29.6 34.7 27 35.5 24 35.5c-5.3 0-9.7-3.4-11.3-8.1l-6.6 5.1C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.6 5.6c-.5.4 7.3-5.4 7.3-15.7 0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  const errorMessage =
    error === "invalid_state" ? "Sign-in session expired — please try again."
    : error === "google_auth_failed" ? "Google sign-in failed — please try again."
    : null;

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your personal calendar">
      <div className="space-y-5">
        {errorMessage && (
          <div className="flex items-start gap-2.5 px-4 py-3.5 rounded-xl animate-fade-in"
            style={{ background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)" }}>
            <div className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0" style={{ background: "var(--accent-red)" }} />
            <p className="text-sm" style={{ color: "var(--accent-red)" }}>{errorMessage}</p>
          </div>
        )}

        <a
          href={googleLoginUrl()}
          className="flex items-center justify-center gap-3 w-full py-4 text-base font-semibold rounded-xl transition-transform hover:scale-[1.01] active:scale-[0.99]"
          style={{ background: "#ffffff", color: "#171717", boxShadow: "0 8px 24px rgba(0,0,0,0.25)" }}
        >
          <GoogleIcon />
          Sign in with Google
        </a>

        <p className="text-center text-sm text-text-dim leading-relaxed">
          Signing in also connects your Google Calendar, so events stay in sync both ways.
        </p>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
