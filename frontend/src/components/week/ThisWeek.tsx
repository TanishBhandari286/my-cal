"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";

import {
  createObjective, deleteObjective, getObjectives, getRangeTasks, updateObjective,
} from "../../lib/api";
import { addDaysStr, fmtHuman, todayIST, weekDays, weekStartOf } from "../../lib/planner";
import { useToast } from "../Toaster";
import { CheckCircle } from "../planner/TaskRow";
import { NavButton } from "../today/DayView";
import type { Objective, Task } from "../../types";

const DEFAULT_MIN = 30; // matches the scheduler's default for tasks without an estimate

const taskMinutes = (t: Task) => t.estimate_minutes ?? DEFAULT_MIN;

export default function ThisWeek() {
  const { toast } = useToast();
  const [weekStart, setWeekStart] = useState<string>(weekStartOf(todayIST()));
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");

  const today = todayIST();
  const currentWeek = weekStartOf(today);
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const weekEnd = days[6];

  const load = useCallback(async () => {
    try {
      const [o, t] = await Promise.all([getObjectives(weekStart), getRangeTasks(weekStart, weekEnd)]);
      setObjectives(o);
      setTasks(t);
    } catch {
      toast("Failed to load the week", "error");
    } finally {
      setLoading(false);
    }
  }, [weekStart, weekEnd, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = input.trim();
    if (!title) return;
    setInput("");
    try {
      await createObjective(title, weekStart);
      await load();
    } catch {
      setInput(title);
      toast("Failed to add objective", "error");
    }
  };

  const toggle = async (o: Objective) => {
    const completed = !o.completed_at;
    setObjectives((prev) =>
      prev.map((x) => (x.id === o.id ? { ...x, completed_at: completed ? new Date().toISOString() : null } : x))
    );
    try {
      await updateObjective(o.id, { completed });
    } catch {
      toast("Failed to update objective", "error");
      await load();
    }
  };

  const remove = async (o: Objective) => {
    setObjectives((prev) => prev.filter((x) => x.id !== o.id));
    try {
      await deleteObjective(o.id);
    } catch {
      toast("Failed to delete objective", "error");
      await load();
    }
  };

  // ── stats ──
  const objDone = objectives.filter((o) => o.completed_at).length;
  const objProgress = objectives.length ? objDone / objectives.length : 0;
  const open = tasks.filter((t) => !t.completed_at);
  const completed = tasks.filter((t) => !!t.completed_at);
  const remainingMin = open.reduce((s, t) => s + taskMinutes(t), 0);
  const doneMin = completed.reduce((s, t) => s + taskMinutes(t), 0);
  const perDay = days.map((d) => {
    const dayTasks = tasks.filter((t) => t.due_date === d);
    return {
      date: d,
      planned: dayTasks.reduce((s, t) => s + taskMinutes(t), 0),
      done: dayTasks.filter((t) => t.completed_at).reduce((s, t) => s + taskMinutes(t), 0),
    };
  });
  const maxMin = Math.max(60, ...perDay.map((p) => p.planned));

  const isCurrent = weekStart === currentWeek;
  const label = `${format(parseISO(weekStart), "MMMM d")} – ${format(parseISO(weekEnd), "MMMM d")}`;

  return (
    <div className="flex flex-col h-full" style={{ background: "var(--bg-base)" }}>
      <div className="h-14 flex items-center gap-2 px-5 flex-shrink-0">
        <NavButton label="Previous week" onClick={() => setWeekStart(addDaysStr(weekStart, -7))}>
          <ChevronLeft size={16} />
        </NavButton>
        <NavButton label="Next week" onClick={() => setWeekStart(addDaysStr(weekStart, 7))}>
          <ChevronRight size={16} />
        </NavButton>
        <NavButton label="Go to this week" wide disabled={isCurrent} onClick={() => setWeekStart(currentWeek)}>
          This week
        </NavButton>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1040px] mx-auto px-6 pb-16 pt-6 flex flex-col lg:flex-row gap-8">
          {/* Objectives */}
          <div className="flex-1 min-w-0">
            <h1 className="text-[26px] font-bold leading-tight text-text-primary">
              {isCurrent ? "This week" : `Week of ${format(parseISO(weekStart), "MMM d")}`}
            </h1>
            <p className="text-[15px] text-text-muted mt-0.5">{label}</p>

            <div className="mt-4 h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${objProgress * 100}%`, background: "var(--accent-green)" }}
              />
            </div>

            <form
              onSubmit={add}
              className="mt-5 flex items-center gap-3 px-3 h-11 rounded-md"
              style={{ background: "var(--bg-elevated)" }}
            >
              <Plus size={16} className="text-text-muted flex-shrink-0" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Add objective"
                aria-label="Add objective"
                className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
            </form>

            {loading ? (
              <p className="text-sm text-text-muted text-center py-12">Loading…</p>
            ) : objectives.length === 0 ? (
              <div className="text-center py-14">
                <p className="text-text-secondary font-medium">No objectives for this week</p>
                <p className="text-sm text-text-muted mt-1">What would make this week a success?</p>
              </div>
            ) : (
              <div className="mt-2">
                {objectives.map((o) => {
                  const done = !!o.completed_at;
                  return (
                    <div
                      key={o.id}
                      className="group flex items-center gap-3 px-3 h-10 mt-[2px] rounded-[3px]"
                      style={{ background: "var(--bg-elevated)" }}
                    >
                      <CheckCircle done={done} onClick={() => toggle(o)} />
                      <span
                        className="flex-1 min-w-0 truncate text-sm font-medium"
                        style={{
                          color: done ? "var(--text-dim)" : "var(--text-primary)",
                          textDecoration: done ? "line-through" : "none",
                        }}
                      >
                        {o.title}
                      </span>
                      <button
                        onClick={() => remove(o)}
                        aria-label="Delete objective"
                        className="hidden group-hover:block p-1 rounded text-text-dim hover:text-accent-red transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="w-full lg:w-[300px] flex-shrink-0 space-y-3">
            <StatCard title="What remains this week">
              <p className="text-[22px] font-bold text-text-primary leading-tight">
                {fmtHuman(remainingMin)} <span className="text-sm font-medium text-text-muted">left on tasks</span>
              </p>
              <p className="text-xs text-text-muted mt-1">
                {open.length} open task{open.length === 1 ? "" : "s"}
              </p>
            </StatCard>

            <StatCard title="Progress this week">
              <p className="text-[22px] font-bold text-text-primary leading-tight">
                {fmtHuman(doneMin)} <span className="text-sm font-medium text-text-muted">completed</span>
              </p>
              <p className="text-xs text-text-muted mt-1">
                {completed.length} of {tasks.length} task{tasks.length === 1 ? "" : "s"} done
              </p>

              <div className="mt-4 flex items-end gap-2 h-[84px]">
                {perDay.map((p) => {
                  const h = (p.planned / maxMin) * 100;
                  const dh = (p.done / maxMin) * 100;
                  return (
                    <div key={p.date} className="flex-1 flex flex-col items-center justify-end h-full" title={`${format(parseISO(p.date), "EEE d")}: ${fmtHuman(p.done)} of ${fmtHuman(p.planned)}`}>
                      <div className="w-full relative rounded-sm overflow-hidden" style={{ height: `${Math.max(h, p.planned ? 4 : 0)}%`, background: "var(--bg-panel)" }}>
                        <div className="absolute bottom-0 left-0 right-0" style={{ height: h ? `${(dh / h) * 100}%` : 0, background: "var(--accent-green)" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex gap-2">
                {perDay.map((p) => (
                  <span
                    key={p.date}
                    className="flex-1 text-center text-[10px] font-semibold"
                    style={{ color: p.date === today ? "var(--accent-blue)" : "var(--text-dim)" }}
                  >
                    {format(parseISO(p.date), "EEEEE")}
                  </span>
                ))}
              </div>
            </StatCard>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md p-4" style={{ background: "var(--bg-elevated)" }}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-text-dim mb-2">{title}</p>
      {children}
    </div>
  );
}
