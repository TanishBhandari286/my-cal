"use client";

import { useEffect, useRef, useState } from "react";

import { Minus, Plus } from "lucide-react";

import {
  Block, FIRST_HOUR, HOUR_PX, LAST_HOUR, WORK_HOURS, ZIGZAG_BG, fmtClock, nowMinutesIST, todayIST,
} from "../../lib/planner";

const ZOOMS = [0.75, 1, 1.5, 2];

/** Dotted zigzag lines marking where the work day starts and ends. */
export function WorkHourLines({ hourPx, left = 0 }: { hourPx: number; left?: number }) {
  return (
    <>
      {[WORK_HOURS.start, WORK_HOURS.end].map((h) => (
        <div
          key={h}
          className="absolute right-0 pointer-events-none"
          style={{
            left,
            top: (h - FIRST_HOUR) * hourPx - 3,
            height: 6,
            backgroundImage: ZIGZAG_BG,
            backgroundRepeat: "repeat-x",
            opacity: 0.7,
          }}
        />
      ))}
    </>
  );
}

/** Hour-by-hour column showing events and projected tasks for one day. */
export default function DayTimeline({
  date,
  blocks,
  onEventClick,
  onSlotClick,
  compact = false,
}: {
  date: string;
  blocks: Block[];
  onEventClick?: (id: string) => void;
  onSlotClick?: (minutes: number) => void;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [nowMin, setNowMin] = useState(nowMinutesIST());
  const [zoomIdx, setZoomIdx] = useState(1);
  const hourPx = HOUR_PX * ZOOMS[zoomIdx];
  const isToday = date === todayIST();

  useEffect(() => {
    const id = setInterval(() => setNowMin(nowMinutesIST()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ref.current) return;
    const target = isToday ? Math.max(nowMinutesIST() - 120, FIRST_HOUR * 60) : 8 * 60;
    ref.current.scrollTop = ((target - FIRST_HOUR * 60) / 60) * hourPx;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isToday, date]);

  const gutter = compact ? 40 : 48;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
    <div className="flex items-center gap-1.5 px-3 pb-1 text-text-dim flex-shrink-0">
      <button onClick={() => setZoomIdx((i) => Math.min(ZOOMS.length - 1, i + 1))} aria-label="Zoom in" className="hover:text-text-primary"><Plus size={13} /></button>
      <span className="text-[11px] w-7 text-center">{ZOOMS[zoomIdx]}x</span>
      <button onClick={() => setZoomIdx((i) => Math.max(0, i - 1))} aria-label="Zoom out" className="hover:text-text-primary"><Minus size={13} /></button>
    </div>
    <div ref={ref} className="flex-1 overflow-y-auto relative">
      <div
        className="relative"
        style={{ height: (LAST_HOUR - FIRST_HOUR + 1) * hourPx }}
        onClick={(e) => {
          if (!onSlotClick) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const y = e.clientY - rect.top;
          const minutes = FIRST_HOUR * 60 + Math.floor(((y / hourPx) * 60) / 15) * 15;
          onSlotClick(minutes);
        }}
      >
        {Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i).map((h) => (
          <div
            key={h}
            className="absolute left-0 right-0 flex items-start pointer-events-none"
            style={{ top: (h - FIRST_HOUR) * hourPx, height: hourPx }}
          >
            <span
              className="text-right pr-2 text-[10px] font-semibold text-text-dim -mt-[7px] select-none"
              style={{ width: gutter }}
            >
              {fmtClock(h * 60)}
            </span>
            <div className="flex-1" style={{ borderTop: "1px solid var(--border-subtle)" }} />
          </div>
        ))}

        <WorkHourLines hourPx={hourPx} left={gutter} />

        {blocks.map((b) => {
          const top = ((Math.max(b.start, FIRST_HOUR * 60) - FIRST_HOUR * 60) / 60) * hourPx;
          const height = Math.max(((b.end - b.start) / 60) * hourPx - 2, 18);
          const isEvent = b.kind === "event";
          const color = isEvent ? b.color || "#4a9eff" : "#f2a93b";
          return (
            <div
              key={`${b.kind}-${b.id}`}
              onClick={(e) => {
                if (isEvent && onEventClick) {
                  e.stopPropagation();
                  onEventClick(b.id);
                }
              }}
              className={`absolute rounded-[3px] overflow-hidden px-2 py-1 text-xs font-semibold ${
                isEvent && onEventClick ? "cursor-pointer hover:brightness-125" : ""
              }`}
              style={{
                left: gutter + 4,
                right: 8,
                top,
                height,
                background: `${color}${isEvent ? "26" : "30"}`,
                borderLeft: isEvent ? `3px solid ${color}` : "none",
                color,
                backgroundImage: isEvent ? undefined : "radial-gradient(rgba(242,169,59,0.25) 1px, transparent 1px)",
                backgroundSize: isEvent ? undefined : "6px 6px",
              }}
              title={`${fmtClock(b.start)} – ${fmtClock(b.end)}  ${b.title}`}
            >
              <div className="truncate">{b.title}</div>
              {isEvent && height > 36 && (
                <div className="text-[10px] font-medium opacity-70">
                  {fmtClock(b.start)} – {fmtClock(b.end)}
                </div>
              )}
            </div>
          );
        })}

        {isToday && nowMin >= FIRST_HOUR * 60 && nowMin <= (LAST_HOUR + 1) * 60 && (
          <div
            className="absolute right-0 pointer-events-none"
            style={{
              left: gutter,
              top: ((nowMin - FIRST_HOUR * 60) / 60) * hourPx,
              borderTop: "2px solid var(--accent-red)",
            }}
          >
            <span className="absolute -left-1 -top-[5px] w-2 h-2 rounded-full" style={{ background: "var(--accent-red)" }} />
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
