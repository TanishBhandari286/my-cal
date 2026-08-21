"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, format, isSameDay, startOfWeek } from "date-fns";
import type { Event } from "../../types";
import { HOUR_HEIGHT, layoutEvents } from "./eventLayout";

const TOTAL_HOURS = 24;
const GUTTER = 56;

interface Props {
  date: Date;               // any date within the week to display
  events: Event[];
  onSlotClick: (start: Date, end: Date) => void;
  onEventClick: (event: Event, e: React.MouseEvent) => void;
}

function timeToMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export default function WeekView({ date, events, onSlotClick, onEventClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nowTop, setNowTop] = useState<number | null>(null);

  // Mon–Sun, matching the backend's week definition.
  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      const scrollHour = Math.max(new Date().getHours() - 1, 0);
      scrollRef.current.scrollTop = scrollHour * HOUR_HEIGHT;
    }, 50);
    return () => clearTimeout(t);
  }, [date]);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowTop((timeToMinutes(now) / 60) * HOUR_HEIGHT);
    };
    update();
    const interval = setInterval(update, 60_000);
    return () => clearInterval(interval);
  }, []);

  const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => i);

  const handleColumnClick = (day: Date) => (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(".week-event-pill")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top + (scrollRef.current?.scrollTop || 0);
    const totalMinutes = (y / HOUR_HEIGHT) * 60;
    const hour = Math.floor(totalMinutes / 60);
    const minute = Math.round((totalMinutes % 60) / 15) * 15;

    const start = new Date(day);
    start.setHours(hour, minute, 0, 0);
    const end = new Date(start);
    end.setHours(start.getHours() + 1, start.getMinutes(), 0, 0);
    onSlotClick(start, end);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* ── Day headers ── */}
      <div className="flex flex-shrink-0" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <div style={{ width: GUTTER, flexShrink: 0 }} />
        {days.map((day) => {
          const isToday = isSameDay(day, new Date());
          return (
            <div
              key={day.toISOString()}
              className="flex-1 flex flex-col items-center py-2"
              style={{ borderLeft: "1px solid var(--border-subtle)" }}
            >
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-dim)" }}
              >
                {format(day, "EEE")}
              </span>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm mt-1"
                style={
                  isToday
                    ? { background: "var(--accent-primary)", color: "white" }
                    : { color: "var(--text-primary)" }
                }
              >
                {format(day, "d")}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Time grid ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="flex relative" style={{ height: `${TOTAL_HOURS * HOUR_HEIGHT}px` }}>
          {/* Hour label gutter */}
          <div style={{ width: GUTTER, flexShrink: 0 }}>
            {hours.map((hour) => (
              <div
                key={hour}
                className="text-right pr-2"
                style={{
                  position: "absolute",
                  top: `${hour * HOUR_HEIGHT - 7}px`,
                  width: GUTTER - 8,
                  color: "var(--text-dim)",
                  fontSize: "11px",
                  fontWeight: 500,
                }}
              >
                {hour === 0 ? "" : format(new Date(2000, 0, 1, hour), "h a")}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const isToday = isSameDay(day, new Date());
            const dayEvents = events.filter((ev) => isSameDay(new Date(ev.start_time), day));
            const blocks = layoutEvents(dayEvents);

            return (
              <div
                key={day.toISOString()}
                className="flex-1 relative select-none"
                style={{ borderLeft: "1px solid var(--border-subtle)", cursor: "crosshair" }}
                onClick={handleColumnClick(day)}
              >
                {/* Hour lines */}
                {hours.map((hour) => (
                  <div
                    key={hour}
                    style={{
                      position: "absolute",
                      top: `${hour * HOUR_HEIGHT}px`,
                      left: 0,
                      right: 0,
                      borderTop: "1px solid var(--border-subtle)",
                    }}
                  >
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
                ))}

                {/* Current time indicator */}
                {isToday && nowTop !== null && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none"
                    style={{ top: `${nowTop}px`, height: "2px", background: "var(--accent-red)" }}
                  >
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ background: "var(--accent-red)", marginTop: "-3px" }}
                    />
                  </div>
                )}

                {/* Event blocks */}
                {blocks.map(({ event, column, totalColumns, top, height }) => {
                  const color = event.color || "#6366f1";
                  const colWidth = `calc(100% / ${totalColumns})`;
                  const leftOffset = `calc(100% / ${totalColumns} * ${column})`;

                  return (
                    <div
                      key={event.id}
                      className="week-event-pill absolute rounded-md overflow-hidden transition-all duration-100"
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        left: leftOffset,
                        width: `calc(${colWidth} - 3px)`,
                        background: `${color}dd`,
                        border: `1px solid ${color}`,
                        padding: "2px 6px",
                        cursor: "pointer",
                        zIndex: 10,
                        opacity: event.completion_status === "missed" ? 0.45 : 1,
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
                      <p
                        className="font-semibold leading-tight truncate"
                        style={{
                          color: "white",
                          fontSize: "11px",
                          textDecoration: event.completion_status === "completed" ? "line-through" : "none",
                        }}
                      >
                        {event.title}
                      </p>
                      {height > 34 && (
                        <p
                          className="leading-tight truncate flex items-center gap-1"
                          style={{ color: "rgba(255,255,255,0.8)", fontSize: "10px" }}
                        >
                          {format(new Date(event.start_time), "h:mm a")}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
