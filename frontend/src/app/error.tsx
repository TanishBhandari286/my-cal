"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-5 px-6 text-center"
      style={{ background: "var(--bg-base)" }}
    >
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center"
        style={{ background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.3)" }}
      >
        <AlertTriangle size={24} style={{ color: "var(--accent-red)" }} />
      </div>
      <div>
        <h1 className="font-display text-2xl font-bold text-text-primary mb-2">Something went wrong</h1>
        <p className="text-sm text-text-muted max-w-sm">
          This page hit an unexpected error. You can try again, or head back to the calendar.
        </p>
      </div>
      <div className="flex items-center gap-3 mt-2">
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-transform active:scale-95"
          style={{ background: "var(--gradient-primary)" }}
        >
          <RotateCcw size={15} />
          Try again
        </button>
        <a
          href="/calendar"
          className="px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
          style={{ color: "var(--text-muted)", border: "1px solid var(--border-subtle)" }}
        >
          Back to calendar
        </a>
      </div>
    </div>
  );
}
