"use client";

import { format, parseISO } from "date-fns";

export const CHANNEL_COLORS = ["#4a9eff", "#f2a93b", "#9a7cf5", "#4cc38a", "#ef5f6b", "#4fb3d9", "#e879a6"];

/** Bars of completed minutes per day; the y-axis label is the rounded-up max in hours. */
export function DailyBars({ days }: { days: { date: string; minutes: number }[] }) {
  const maxHr = Math.max(2, Math.ceil(Math.max(...days.map((d) => d.minutes)) / 60));
  return (
    <div className="relative pl-9">
      <span className="absolute left-0 top-0 text-[11px] text-text-dim">{maxHr} hr</span>
      <div className="flex items-end gap-3 h-[150px]" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        {days.map((d) => (
          <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full" title={`${format(parseISO(d.date), "EEEE")}: ${(d.minutes / 60).toFixed(1)} hr`}>
            <div
              className="w-full max-w-[18px] rounded-t-sm"
              style={{
                height: `${(d.minutes / 60 / maxHr) * 100}%`,
                minHeight: d.minutes ? 3 : 2,
                background: d.minutes ? "var(--accent-green)" : "var(--bg-panel)",
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-3 mt-1.5">
        {days.map((d) => (
          <span key={d.date} className="flex-1 text-center text-xs text-text-muted">
            {format(parseISO(d.date), "EEE")}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Donut of time per channel (tag). */
export function Donut({ slices }: { slices: { label: string; minutes: number }[] }) {
  const total = slices.reduce((s, x) => s + x.minutes, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center">
      <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Time by channel">
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth="22" />
        {total > 0 &&
          slices.map((s, i) => {
            const len = (s.minutes / total) * c;
            const el = (
              <circle
                key={s.label}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={CHANNEL_COLORS[i % CHANNEL_COLORS.length]}
                strokeWidth="22"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <ul className="mt-3 space-y-1 text-xs text-text-secondary">
        {total === 0 && <li className="text-text-muted">Nothing completed yet</li>}
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: CHANNEL_COLORS[i % CHANNEL_COLORS.length] }} />
            {s.label}
            <span className="text-text-dim">{Math.round((s.minutes / 60) * 10) / 10} hr</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
