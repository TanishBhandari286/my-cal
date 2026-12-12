"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { getDayTasks, getEvents } from "../../lib/api";
import { Block, DEFAULT_ESTIMATE, WORK_START_MIN, minutesOfDayIST, scheduleTasks } from "../../lib/planner";
import { useToast } from "../Toaster";
import type { Event, Task } from "../../types";

/** Everything the day views need for one date: tasks, events and the derived schedule. */
export function useDayData(date: string) {
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [t, e] = await Promise.all([
        getDayTasks(date),
        getEvents(`${date}T00:00:00+05:30`, `${date}T23:59:59+05:30`),
      ]);
      setTasks(t);
      setEvents(e);
    } catch {
      toast("Failed to load your day", "error");
    } finally {
      setLoading(false);
    }
  }, [date, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const open = useMemo(() => tasks.filter((t) => !t.completed_at), [tasks]);
  const done = useMemo(() => tasks.filter((t) => !!t.completed_at), [tasks]);

  const eventBlocks: Block[] = useMemo(
    () =>
      events.map((e) => ({
        id: e.id,
        title: e.title,
        start: minutesOfDayIST(e.start_time),
        end: Math.max(minutesOfDayIST(e.end_time), minutesOfDayIST(e.start_time) + 15),
        color: e.color,
        kind: "event" as const,
      })),
    [events]
  );

  const starts = useMemo(() => scheduleTasks(open, eventBlocks, date), [open, eventBlocks, date]);

  const taskBlocks: Block[] = useMemo(
    () =>
      open.map((t) => {
        const s = starts.get(t.id) ?? WORK_START_MIN;
        return { id: t.id, title: t.title, start: s, end: s + (t.estimate_minutes ?? DEFAULT_ESTIMATE), kind: "task" as const };
      }),
    [open, starts]
  );

  const totalEstimate = open.reduce((sum, t) => sum + (t.estimate_minutes ?? 0), 0);
  const progress = tasks.length ? done.length / tasks.length : 0;

  return { tasks, setTasks, events, loading, load, open, done, eventBlocks, taskBlocks, starts, totalEstimate, progress };
}

export type DayData = ReturnType<typeof useDayData>;
