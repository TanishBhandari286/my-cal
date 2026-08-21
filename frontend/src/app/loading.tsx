import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-4"
      style={{ background: "var(--bg-base)" }}
    >
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--accent-cyan)" }} />
      <p className="text-sm text-text-dim">Loading…</p>
    </div>
  );
}
