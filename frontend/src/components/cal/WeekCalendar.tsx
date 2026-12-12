"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

import { getEvents, getRangeTasks } from "../../lib/api";
import {
  Block, DEFAULT_ESTIMATE, FIRST_HOUR, HOUR_PX, LAST_HOUR, WORK_START_MIN,
  addDaysStr, dateOfIST, fmtClock, minutesOfDayIST, nowMinutesIST, scheduleTasks, todayIST, weekDays, weekStartOf,
} from "../../lib/planner";
import { useToast } from "../Toaster";
import EventModal from "../calendar/EventModal";
import DayTaskList from "../planner/DayTaskList";
import { WorkHourLines } from "../planner/DayTimeline";
import { useDayData } from "../planner/useDayData";
import { NavButton } from "../today/DayView";
import type { Event, Task } from "../../types";

const GUTTER = 52;

export default function WeekCalendar() {
  const { toast } = useToast();
  const today = todayIST();
  const [weekStart, setWeekStart] = useState<string>(weekStartOf(today));
  const [selected, setSelected] = useState<string>(today);
  const [events, setEvents] = useState<Event[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [modal, setModal] = useState<{ event?: Event; start?: Date; end?: Date } | null>(null);
  const [nowMin, setNowMin] = useState(nowMinutesIST());
  const scrollRef = useRef<HTMLDivElement>(null);

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const dayData = useDayData(selected);

  const loadWeek = useCallback(async () => {
    try {
      const [e, t] = await Promise.all([
        getEvents(`${days[0]}T00:00:00+05:30`, `${days[6]}T23:59:59+05:30`),
        getRangeTasks(days[0], days[6]),
      ]);
      setEvents(e);
      setTasks(t);
    } catch {
      toast("Failed to load the calendar", "error");
    }
  }, [days, toast]);

  useEffect(() => {
    loadWeek();
  }, [loadWeek]);

  // the side panel edits tasks; keep the grid in sync
  useEffect(() => {
    loadWeek();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayData.tasks]);

  useEffect(() => {
    const id = setInterval(() => setNowMin(nowMinutesIST()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = ((Math.max(nowMinutesIST() - 120, 7 * 60) - FIRST_HOUR * 60) / 60) * HOUR_PX;
    }
  }, []);

  // blocks per day
  const blocksByDay = useMemo(() => {
    const map = new Map<string, Block[]>();
    for (const d of days) {
      const evs: Block[] = events
        .filter((e) => dateOfIST(e.start_time) === d)
        .map((e) => ({
          id: e.id,
          title: e.title,
          start: minutesOfDayIST(e.start_time),
          end: Math.max(minutesOfDayIST(e.end_time), minutesOfDayIST(e.start_time) + 15),
          color: e.color,
          kind: "event" as const,
        }));
      const open = tasks.filter((t) => t.due_date === d && !t.completed_at);
      const starts = scheduleTasks(open, evs, d);
      const tb: Block[] = open.map((t) => {
        const s = starts.get(t.id) ?? WORK_START_MIN;
        return { id: t.id, title: t.title, start: s, end: s + (t.estimate_minutes ?? DEFAULT_ESTIMATE), kind: "task" as const };
      });
      map.set(d, [...evs, ...tb]);
    }
    return map;
  }, [days, events, tasks]);

  const slotToDate = (date: string, minutes: number) =>
    new Date(`${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00+05:30`);

  const openNew = (date: string, minutes: number) =>
    setModal({ start: slotToDate(date, minutes), end: slotToDate(date, minutes + 60) });

  const label = `${format(parseISO(days[0]), "MMM d")} – ${format(parseISO(days[6]), "MMM d, yyyy")}`;

  return (
    <div className="flex h-full" style={{ background: "var(--bg-base)" }}>
      {/* ── Week grid ── */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-14 flex items-center gap-2 px-5 flex-shrink-0">
          <NavButton label="Previous week" onClick={() => setWeekStart(addDaysStr(weekStart, -7))}>
            <ChevronLeft size={16} />
          </NavButton>
          <NavButton label="Next week" onClick={() => setWeekStart(addDaysStr(weekStart, 7))}>
            <ChevronRight size={16} />
          </NavButton>
          <NavButton
            label="Go to this week"
            wide
            disabled={weekStart === weekStartOf(today)}
            onClick={() => {
              setWeekStart(weekStartOf(today));
              setSelected(today);
            }}
          >
            This week
          </NavButton>
          <span className="ml-2 text-sm font-semibold text-text-secondary">{label}</span>
          <span className="flex-1" />
          <button
            onClick={() => openNew(selected, Math.max(Math.ceil(nowMinutesIST() / 30) * 30, 8 * 60))}
            className="h-8 px-3 rounded-md text-sm font-semibold flex items-center gap-1.5"
            style={{ background: "var(--accent-blue)", color: "#08090a" }}
          >
            <Plus size={14} /> New event
          </button>
        </div>

        {/* day headers */}
        <div className="flex flex-shrink-0 pr-2" style={{ paddingLeft: GUTTER }}>
          {days.map((d) => {
            const isToday = d === today;
            const isSel = d === selected;
            return (
              <button
                key={d}
                onClick={() => setSelected(d)}
                className="flex-1 min-w-0 py-2 flex flex-col items-center gap-1 transition-colors hover:bg-bg-elevated rounded-md"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-text-dim">
                  {format(parseISO(d), "EEE")}
                </span>
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-lg font-semibold"
                  style={{
                    background: isToday ? "var(--accent-blue)" : isSel ? "var(--bg-panel)" : "transparent",
                    color: isToday ? "#08090a" : "var(--text-primary)",
                  }}
                >
                  {format(parseISO(d), "d")}
                </span>
              </button>
            );
          })}
        </div>

        {/* grid */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="relative flex" style={{ height: (LAST_HOUR - FIRST_HOUR + 1) * HOUR_PX }}>
            {/* hour labels + lines */}
            <div className="flex-shrink-0 relative" style={{ width: GUTTER }}>
              {Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i).map((h) => (
                <span
                  key={h}
                  className="absolute right-2 text-[11px] text-text-dim select-none -mt-[7px]"
                  style={{ top: (h - FIRST_HOUR) * HOUR_PX }}
                >
                  {fmtClock(h * 60)}
                </span>
              ))}
            </div>

            <div className="flex-1 relative flex pr-2">
              {Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => i).map((i) => (
                <div
                  key={i}
                  className="absolute left-0 right-2 pointer-events-none"
                  style={{ top: i * HOUR_PX, borderTop: "1px solid var(--border-subtle)" }}
                />
              ))}

              {days.map((d) => {
                const isToday = d === today;
                return (
                  <div
                    key={d}
                    className="flex-1 min-w-0 relative"
                    style={{
                      borderLeft: "1px solid var(--border-subtle)",
                      background: isToday ? "rgba(74,158,255,0.04)" : "transparent",
                    }}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const minutes = FIRST_HOUR * 60 + Math.floor((((e.clientY - rect.top) / HOUR_PX) * 60) / 15) * 15;
                      setSelected(d);
                      openNew(d, minutes);
                    }}
                  >
                    <WorkHourLines hourPx={HOUR_PX} />
                    {(blocksByDay.get(d) ?? []).map((b) => {
                      const top = ((Math.max(b.start, FIRST_HOUR * 60) - FIRST_HOUR * 60) / 60) * HOUR_PX;
                      const height = Math.max(((b.end - b.start) / 60) * HOUR_PX - 2, 18);
                      const isEvent = b.kind === "event";
                      const color = isEvent ? b.color || "#4a9eff" : "#f2a93b";
                      return (
                        <div
                          key={`${b.kind}-${b.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isEvent) {
                              const ev = events.find((x) => x.id === b.id);
                              if (ev) setModal({ event: ev });
                            } else {
                              setSelected(d);
                            }
                          }}
                          className="absolute left-0.5 right-1 rounded-[3px] overflow-hidden px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer hover:brightness-125"
                          style={{
                            top,
                            height,
                            background: `${color}${isEvent ? "26" : "22"}`,
                            borderLeft: `3px solid ${color}`,
                            color,
                            backgroundImage: isEvent ? undefined : "radial-gradient(rgba(242,169,59,0.25) 1px, transparent 1px)",
                            backgroundSize: isEvent ? undefined : "6px 6px",
                          }}
                          title={`${fmtClock(b.start)} – ${fmtClock(b.end)}  ${b.title}`}
                        >
                          <div className="truncate">{b.title}</div>
                          {height > 34 && (
                            <div className="text-[10px] font-medium opacity-70">{fmtClock(b.start)}</div>
                          )}
                        </div>
                      );
                    })}

                    {isToday && nowMin >= FIRST_HOUR * 60 && nowMin <= (LAST_HOUR + 1) * 60 && (
                      <div
                        className="absolute left-0 right-0 pointer-events-none"
                        style={{ top: ((nowMin - FIRST_HOUR * 60) / 60) * HOUR_PX, borderTop: "2px solid var(--accent-red)" }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Selected day ── */}
      <aside
        className="hidden xl:block flex-shrink-0 w-[360px] overflow-y-auto"
        style={{ background: "var(--bg-surface)", borderLeft: "1px solid var(--border-subtle)" }}
      >
        <div className="px-5 pt-6 pb-16">
          <DayTaskList date={selected} day={dayData} large={false} />
        </div>
      </aside>

      {modal && (
        <EventModal
          event={modal.event}
          defaultStart={modal.start}
          defaultEnd={modal.end}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            loadWeek();
            dayData.load();
          }}
        />
      )}
    </div>
  );
}
