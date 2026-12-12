"use client";

import { ArrowLeft } from "lucide-react";

/** Top bar shared by ritual screens: a read-only period chip. */
export function RitualTopBar({ label }: { label: string }) {
  return (
    <div className="h-14 flex items-center px-5 flex-shrink-0">
      <span
        className="h-7 px-2.5 rounded text-xs font-semibold flex items-center text-text-secondary"
        style={{ background: "var(--bg-elevated)" }}
      >
        {label}
      </span>
    </div>
  );
}

export function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h1 className="text-[26px] font-bold leading-tight text-text-primary">{title}</h1>
      <p className="text-[15px] text-text-muted mt-1">{subtitle}</p>
    </>
  );
}

const btn =
  "h-9 px-4 rounded text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors";

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Back" className={`${btn} px-3`} style={{ border: "1px solid var(--border)" }}>
      <ArrowLeft size={15} />
    </button>
  );
}

export function StepButton({
  children,
  onClick,
  wide,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${btn} ${wide ? "flex-1" : ""} flex items-center justify-center gap-2 disabled:opacity-50`}
      style={{ border: "1px solid var(--border)" }}
    >
      {children}
    </button>
  );
}

export function StatCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md p-4" style={{ background: "var(--bg-elevated)" }}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-text-dim mb-2">{title}</p>
      {children}
    </div>
  );
}

export function FooterLinks({ children }: { children: React.ReactNode }) {
  return <div className="absolute bottom-4 left-[49px] text-xs text-text-dim flex items-center gap-2">{children}</div>;
}
