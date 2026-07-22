"use client";

import { useEffect, useRef, useState } from "react";
import { format, isSameDay } from "date-fns";
import { X, Plus, Repeat } from "lucide-react";
import type { Event } from "../../types";

const HOUR_HEIGHT = 64; // px per hour
const START_HOUR = 0;   // midnight
const END_HOUR = 24;    // midnight next day
const TOTAL_HOURS = END_HOUR - START_HOUR;

interface EventBlock {
  event: Event;
  column: number;
  totalColumns: number;
  top: number;    // px
  height: number; // px
}

interface Props {
  date: Date;
  events: Event[];
  onClose: () => void;
  onSlotClick: (start: Date, end: Date) => void;
  onEventClick: (event: Event, e: React.MouseEvent) => void;
}

function timeToMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function layoutEvents(events: Event[]): EventBlock[] {
  if (events.length === 0) return [];

  // Sort by start time
  const sorted = [...events].sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );

  // Simple overlap detection — group overlapping events into columns
  const blocks: EventBlock[] = sorted.map((ev) => {
    const start = new Date(ev.start_time);
    const end = new Date(ev.end_time);
    const startMin = timeToMinutes(start);
    const endMin = Math.max(timeToMinutes(end), startMin + 30); // min 30 min height
    const top = (startMin / 60) * HOUR_HEIGHT;
    const height = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 28);
    return { event: ev, column: 0, totalColumns: 1, top, height };
  });

  // Assign columns for overlapping events
  const cols: number[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const startPx = b.top;
    const endPx = b.top + b.height;
    let col = 0;
    while (cols[col] !== undefined && cols[col] > startPx) col++;
    b.column = col;
    cols[col] = endPx;
  }

  // Compute total columns per overlap group
  const maxCol = Math.max(...blocks.map((b) => b.column));
  for (const b of blocks) {
    // Find all events that overlap with this one
    const overlapping = blocks.filter(
      (other) => other.top < b.top + b.height && other.top + other.height > b.top
    );
    b.totalColumns = Math.max(...overlapping.map((o) => o.column)) + 1;
  }

  return blocks;
}

export default function DayPanel({ date, events, onClose, onSlotClick, onEventClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nowTop, setNowTop] = useState<number | null>(null);

  const isToday = isSameDay(date, new Date());

  // Scroll to current time or 7 AM on mount
  useEffect(() => {
    const scrollTo = () => {
      if (!scrollRef.current) return;
      const now = new Date();
      const scrollHour = isToday ? Math.max(now.getHours() - 1, 0) : 7;
      scrollRef.current.scrollTop = scrollHour * HOUR_HEIGHT;
    };
    const timer = setTimeout(scrollTo, 50);
    return () => clearTimeout(timer);
  }, [date, isToday]);

  // Update current time indicator
  useEffect(() => {
    if (!isToday) { setNowTop(null); return; }
    const update = () => {
      const now = new Date();
      const minutes = timeToMinutes(now);
      setNowTop((minutes / 60) * HOUR_HEIGHT);
    };
    update();
    const interval = setInterval(update, 60_000);
    return () => clearInterval(interval);
  }, [isToday]);

  // Filter events for this day
  const dayEvents = events.filter((ev) =>
    isSameDay(new Date(ev.start_time), date)
  );

  const blocks = layoutEvents(dayEvents);

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Don't trigger if clicking on an event
    if ((e.target as HTMLElement).closest(".day-event-pill")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top + (scrollRef.current?.scrollTop || 0);
    const totalMinutes = (y / HOUR_HEIGHT) * 60;
    const hour = Math.floor(totalMinutes / 60);
    const minute = Math.round((totalMinutes % 60) / 15) * 15;

    const start = new Date(date);
    start.setHours(hour, minute, 0, 0);
    const end = new Date(start);
    end.setHours(start.getHours() + 1, start.getMinutes(), 0, 0);
    onSlotClick(start, end);
  };

  const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => i + START_HOUR);

  return (
    <div
      className="flex flex-col h-full animate-slide-right"
      style={{
        background: "var(--bg-surface)",
        borderLeft: "1px solid var(--border-subtle)",
        width: "380px",
        flexShrink: 0,
      }}
    >
      {/* ── Header ── */}
      <div
        className="flex items-center justify-between px-4 py-3 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-center gap-3">
          {/* Day number badge — matches Google Calendar style */}
          <div className="flex flex-col items-center">
            <span
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "var(--text-muted)", fontSize: "11px" }}
            >
              {format(date, "EEE")}
            </span>
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg mt-0.5"
              style={
                isToday
                  ? { background: "var(--accent-primary)", color: "white" }
                  : { background: "var(--bg-elevated)", color: "var(--text-primary)" }
              }
            >
              {format(date, "d")}
            </div>
          </div>
          <div>
            <p className="font-semibold text-base" style={{ color: "var(--text-primary)" }}>
              {format(date, "MMMM yyyy")}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {dayEvents.length} event{dayEvents.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick new event for this day */}
          <button
            onClick={() => {
              const start = new Date(date);
              start.setHours(9, 0, 0, 0);
              const end = new Date(date);
              end.setHours(10, 0, 0, 0);
              onSlotClick(start, end);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors btn-primary"
            title="New event"
          >
            <Plus size={15} />
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
              (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "transparent";
              (e.currentTarget as HTMLElement).style.color = "var(--text-muted)";
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* ── Time grid ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {/* Grid area */}
        <div
          className="relative select-none"
          style={{
            height: `${TOTAL_HOURS * HOUR_HEIGHT}px`,
            cursor: "crosshair",
          }}
          onClick={handleGridClick}
        >
          {/* Hour labels + lines */}
          {hours.map((hour) => (
            <div
              key={hour}
              className="absolute left-0 right-0 flex"
              style={{ top: `${hour * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
            >
              {/* Time label */}
              <div
                className="flex-shrink-0 text-right pr-3 pt-1"
                style={{ width: "56px", color: "var(--text-dim)", fontSize: "11px", fontWeight: 500 }}
              >
                {hour === 0 ? "" : format(new Date(2000, 0, 1, hour), "h a")}
              </div>
              {/* Hour line */}
              <div
                className="flex-1"
                style={{
                  borderTop: `1px solid var(--border-subtle)`,
                  position: "relative",
                }}
              >
                {/* Half-hour dashed line */}
                <div
                  style={{
                    position: "absolute",
                    top: `${HOUR_HEIGHT / 2}px`,
                    left: 0,
                    right: 0,
                    borderTop: "1px dashed var(--border-subtle)",
                    opacity: 0.5,
                  }}
                />
              </div>
            </div>
          ))}

          {/* Current time indicator */}
          {nowTop !== null && (
            <div
              className="absolute left-0 right-0 z-20 pointer-events-none"
              style={{ top: `${nowTop}px` }}
            >
              <div className="flex items-center">
                <div
                  style={{ width: "56px", display: "flex", justifyContent: "flex-end", paddingRight: "6px" }}
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: "var(--accent-red)", marginTop: "-4px" }}
                  />
                </div>
                <div
                  className="flex-1"
                  style={{ height: "2px", background: "var(--accent-red)" }}
                />
              </div>
            </div>
          )}

          {/* Event blocks */}
          {blocks.map(({ event, column, totalColumns, top, height }) => {
            const color = event.color || "#6366f1";
            const isRecurring = !!event.recurrence_rule;
            const startFmt = format(new Date(event.start_time), "h:mm a");
            const endFmt = format(new Date(event.end_time), "h:mm a");
            const colWidth = `calc((100% - 56px) / ${totalColumns})`;
            const leftOffset = `calc(56px + (100% - 56px) / ${totalColumns} * ${column})`;

            return (
              <div
                key={event.id}
                className="day-event-pill absolute rounded-lg overflow-hidden transition-all duration-100"
                style={{
                  top: `${top}px`,
                  height: `${height}px`,
                  left: leftOffset,
                  width: `calc(${colWidth} - 4px)`,
                  background: `${color}dd`,
                  border: `1px solid ${color}`,
                  padding: "4px 8px",
                  cursor: "pointer",
                  boxShadow: `0 2px 8px ${color}33`,
                  zIndex: 10,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onEventClick(event, e);
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.filter = "brightness(1.15)";
                  (e.currentTarget as HTMLElement).style.zIndex = "20";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.filter = "none";
                  (e.currentTarget as HTMLElement).style.zIndex = "10";
                }}
              >
                <div className="flex items-start gap-1 h-full overflow-hidden">
                  <div
                    className="w-0.5 rounded-full flex-shrink-0 self-stretch"
                    style={{ background: "rgba(255,255,255,0.6)", marginRight: "2px" }}
                  />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <p
                      className="font-semibold leading-tight truncate"
                      style={{ color: "white", fontSize: "12px" }}
                    >
                      {event.title}
                    </p>
                    {height > 40 && (
                      <p
                        className="leading-tight truncate flex items-center gap-1"
                        style={{ color: "rgba(255,255,255,0.8)", fontSize: "11px", marginTop: "1px" }}
                      >
                        {startFmt} – {endFmt}
                        {isRecurring && <Repeat size={8} />}
                      </p>
                    )}
                    {height > 60 && event.location && (
                      <p
                        className="leading-tight truncate"
                        style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px", marginTop: "1px" }}
                      >
                        📍 {event.location}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
