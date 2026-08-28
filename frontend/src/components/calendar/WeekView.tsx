"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, format, isSameDay, startOfWeek } from "date-fns";
import { EVENT_COLORS, type Event } from "../../types";
import { layoutEvents } from "./eventLayout";

// layoutEvents solves one thing: pack overlapping 1D time intervals into
// parallel tracks, returning {top, height, column, totalColumns} in px. That's
// orientation-agnostic — here we reinterpret top/height as left/width (position
// along the hour axis) and column/totalColumns as which vertical lane within a
// day's row an event sits in, instead of which side-by-side column in a day's
// timeline. Same math, axes swapped.
const HOUR_WIDTH = 140; // px per hour — wide enough that a 30-60min event's title is actually readable
const LANE_HEIGHT = 26; // px per stacked-event lane within a day row
const DAY_LABEL_WIDTH = 84;
const TOTAL_HOURS = 24;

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
  const [nowLeft, setNowLeft] = useState<number | null>(null);

  // Mon–Sun, matching the backend's week definition.
  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      const scrollHour = Math.max(new Date().getHours() - 2, 0);
      scrollRef.current.scrollLeft = scrollHour * HOUR_WIDTH;
    }, 50);
    return () => clearTimeout(t);
  }, [date]);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowLeft((timeToMinutes(now) / 60) * HOUR_WIDTH);
    };
    update();
    const interval = setInterval(update, 60_000);
    return () => clearInterval(interval);
  }, []);

  const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => i);
  const totalWidth = TOTAL_HOURS * HOUR_WIDTH;

  const handleRowClick = (day: Date) => (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(".week-event-pill")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const totalMinutes = (x / HOUR_WIDTH) * 60;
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
      <div ref={scrollRef} className="flex-1 overflow-auto">
        <div className="flex flex-col" style={{ width: DAY_LABEL_WIDTH + totalWidth, minWidth: "100%", minHeight: "100%" }}>
          {/* ── Hour header ── */}
          <div
            className="flex sticky top-0 z-20 flex-shrink-0"
            style={{ background: "var(--bg-base)", borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div
              style={{
                width: DAY_LABEL_WIDTH, flexShrink: 0, position: "sticky", left: 0, zIndex: 30,
                background: "var(--bg-base)",
              }}
            />
            {hours.map((hour) => (
              <div
                key={hour}
                className="flex-shrink-0 text-center py-2"
                style={{ width: HOUR_WIDTH, borderLeft: "1px solid var(--border-subtle)" }}
              >
                <span className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>
                  {hour === 0 ? "" : format(new Date(2000, 0, 1, hour), "h a")}
                </span>
              </div>
            ))}
          </div>

          {/* ── Day rows — each takes an equal share of whatever height is left,
               same as day columns used to equally share the available width ── */}
          <div className="flex flex-col flex-1">
          {days.map((day) => {
            const isToday = isSameDay(day, new Date());
            const dayEvents = events.filter((ev) => isSameDay(new Date(ev.start_time), day));
            const blocks = layoutEvents(dayEvents, HOUR_WIDTH);
            const lanes = Math.max(1, ...blocks.map((b) => b.totalColumns));
            const minRowHeight = lanes * LANE_HEIGHT + 14;

            return (
              <div
                key={day.toISOString()}
                className="flex relative flex-1"
                style={{ borderBottom: "1px solid var(--border-subtle)", minHeight: minRowHeight }}
              >
                {/* Day label gutter — sticky while hours scroll underneath */}
                <div
                  className="flex flex-col items-start justify-center px-3"
                  style={{
                    width: DAY_LABEL_WIDTH, flexShrink: 0, position: "sticky", left: 0, zIndex: 10,
                    background: "var(--bg-base)", borderRight: "1px solid var(--border-subtle)",
                  }}
                >
                  <span
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--text-dim)" }}
                  >
                    {format(day, "EEE")}
                  </span>
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs mt-0.5"
                    style={
                      isToday
                        ? { background: "var(--accent-primary)", color: "white" }
                        : { color: "var(--text-primary)" }
                    }
                  >
                    {format(day, "d")}
                  </div>
                </div>

                {/* Hour track */}
                <div
                  className="relative select-none"
                  style={{ width: totalWidth, flexShrink: 0, cursor: "crosshair" }}
                  onClick={handleRowClick(day)}
                >
                  {/* Hour lines */}
                  {hours.map((hour) => (
                    <div
                      key={hour}
                      style={{
                        position: "absolute", left: `${hour * HOUR_WIDTH}px`, top: 0, bottom: 0,
                        borderLeft: "1px solid var(--border-subtle)",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute", left: `${HOUR_WIDTH / 2}px`, top: 0, bottom: 0,
                          borderLeft: "1px dashed var(--border-subtle)", opacity: 0.5,
                        }}
                      />
                    </div>
                  ))}

                  {/* Current time indicator */}
                  {isToday && nowLeft !== null && (
                    <div
                      className="absolute top-0 bottom-0 z-20 pointer-events-none"
                      style={{ left: `${nowLeft}px`, width: "2px", background: "var(--accent-red)" }}
                    >
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ background: "var(--accent-red)", marginLeft: "-3px" }}
                      />
                    </div>
                  )}

                  {/* Event lanes — flex rows sharing the day row's actual (browser-computed)
                      height equally, so a pill scales with real row height instead of
                      sitting at a fixed pixel offset that looks stranded once rows flex. */}
                  <div className="relative flex flex-col h-full">
                    {Array.from({ length: lanes }, (_, laneIdx) => (
                      <div key={laneIdx} className="relative flex-1">
                        {blocks.filter((b) => b.column === laneIdx).map(({ event, top, height }) => {
                          const color = event.color || EVENT_COLORS[0].value;
                          return (
                            <div
                              key={event.id}
                              className="week-event-pill absolute rounded-md overflow-hidden transition-all duration-100 flex items-center gap-1.5"
                              style={{
                                left: `${top}px`,
                                width: `${Math.max(height, 64)}px`,
                                top: "2px",
                                bottom: "2px",
                                background: `${color}dd`,
                                border: `1px solid ${color}`,
                                padding: "0 6px",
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
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}
