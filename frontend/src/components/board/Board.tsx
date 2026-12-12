"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Flag, Plus } from "lucide-react";

import { createTask, deleteTask, getRangeTasks, getTasks, updateTask } from "../../lib/api";
import { DURATION_PRESETS, addDaysStr, fmtClock, fmtDuration, parseQuickAdd, scheduleTasks, todayIST } from "../../lib/planner";
import TaskDetailModal from "../planner/TaskDetailModal";
import { useToast } from "../Toaster";
import DayTimeline from "../planner/DayTimeline";
import { useDayData } from "../planner/useDayData";
import { CheckCircle, EstimatePill, Tag } from "../planner/TaskRow";
import { NavButton } from "../today/DayView";
import type { Task } from "../../types";

const DAYS = 7;

export default function Board() {
  const { toast } = useToast();
  const [start, setStart] = useState<string>(todayIST());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<{ id: string; date: string } | null>(null);

  const today = todayIST();
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDaysStr(start, i)), [start]);
  const todayPanel = useDayData(today);

  const load = useCallback(async () => {
    try {
      const [range, current] = await Promise.all([getRangeTasks(days[0], days[DAYS - 1]), getTasks("today")]);
      // unfinished work from earlier days rolls into today's column
      const overdue = current.filter((t) => t.due_date && t.due_date < today);
      const seen = new Set(range.map((t) => t.id));
      setTasks([...range, ...overdue.filter((t) => !seen.has(t.id))]);
    } catch {
      toast("Failed to load the board", "error");
    } finally {
      setLoading(false);
    }
  }, [days, today, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const columnOf = (t: Task) => (t.due_date && t.due_date < today && !t.completed_at ? today : t.due_date || today);

  const patch = (id: string, change: Partial<Task>) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...change } : t)));

  const refreshAll = async () => {
    await Promise.all([load(), todayPanel.load()]);
  };

  const add = async (date: string, input: string) => {
    const { title, tag, estimate } = parseQuickAdd(input);
    if (!title) return false;
    try {
      await createTask({ title, tag, estimate_minutes: estimate, due_date: date });
      await refreshAll();
      return true;
    } catch {
      toast("Failed to add task", "error");
      return false;
    }
  };

  const toggle = async (t: Task) => {
    const completed = !t.completed_at;
    patch(t.id, { completed_at: completed ? new Date().toISOString() : null });
    try {
      await updateTask(t.id, { completed });
    } catch {
      toast("Failed to update task", "error");
    }
    await refreshAll();
  };

  const remove = async (t: Task) => {
    setTasks((prev) => prev.filter((x) => x.id !== t.id));
    try {
      await deleteTask(t.id);
      await todayPanel.load();
    } catch {
      toast("Failed to delete task", "error");
      await refreshAll();
    }
  };

  const cycleEstimate = async (t: Task) => {
    const next = DURATION_PRESETS.find((p) => p > (t.estimate_minutes ?? 0)) ?? null;
    patch(t.id, { estimate_minutes: next });
    try {
      await updateTask(t.id, { estimate_minutes: next });
      await todayPanel.load();
    } catch {
      await refreshAll();
    }
  };

  const togglePriority = async (t: Task) => {
    const next = t.priority > 0 ? 0 : 3;
    patch(t.id, { priority: next });
    try {
      await updateTask(t.id, { priority: next });
    } catch {
      await refreshAll();
    }
  };

  const drop = async (date: string) => {
    const id = dragId;
    setDragId(null);
    setOverCol(null);
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (!task || columnOf(task) === date) return;
    patch(id, { due_date: date });
    try {
      await updateTask(id, { due_date: date });
      await refreshAll();
    } catch {
      toast("Failed to move task", "error");
      await refreshAll();
    }
  };

  return (
    <div className="flex h-full" style={{ background: "var(--bg-base)" }}>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-14 flex items-center gap-2 px-5 flex-shrink-0">
          <NavButton label="Previous week" onClick={() => setStart(addDaysStr(start, -DAYS))}>
            <ChevronLeft size={16} />
          </NavButton>
          <NavButton label="Next week" onClick={() => setStart(addDaysStr(start, DAYS))}>
            <ChevronRight size={16} />
          </NavButton>
          <NavButton label="Go to today" wide disabled={start === today} onClick={() => setStart(today)}>
            Today
          </NavButton>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-hidden px-5 pb-4">
          <div className="flex gap-4 h-full">
            {days.map((date) => {
              // same order the timeline uses (manual position, then creation), so start times line up
              const col = tasks
                .filter((t) => columnOf(t) === date)
                .sort(
                  (a, b) =>
                    (a.position ?? 1e9) - (b.position ?? 1e9) || a.created_at.localeCompare(b.created_at)
                );
              const open = col.filter((t) => !t.completed_at);
              const doneCount = col.length - open.length;
              const total = open.reduce((s, t) => s + (t.estimate_minutes ?? 0), 0);
              const starts = scheduleTasks(open, date === today ? todayPanel.eventBlocks : [], date);
              return (
                <Column
                  key={date}
                  date={date}
                  isToday={date === today}
                  highlight={overCol === date}
                  open={open}
                  done={col.filter((t) => !!t.completed_at)}
                  progress={col.length ? doneCount / col.length : 0}
                  total={total}
                  starts={starts}
                  onOpen={(t) => setOpenTask({ id: t.id, date })}
                  loading={loading}
                  onAdd={add}
                  onToggle={toggle}
                  onDelete={remove}
                  onEstimate={cycleEstimate}
                  onPriority={togglePriority}
                  onDragStart={setDragId}
                  onDragOver={() => setOverCol(date)}
                  onDrop={() => drop(date)}
                />
              );
            })}
          </div>
        </div>
      </div>

      <aside
        className="hidden xl:flex flex-col flex-shrink-0 w-[300px]"
        style={{ background: "var(--bg-surface)", borderLeft: "1px solid var(--border-subtle)" }}
      >
        <div className="h-14 flex items-center px-4 text-sm font-semibold text-text-secondary flex-shrink-0">
          Today · {format(parseISO(today), "MMM d")}
        </div>
        <DayTimeline date={today} blocks={[...todayPanel.eventBlocks, ...todayPanel.taskBlocks]} />
      </aside>

      {openTask && (
        <TaskDetailModal
          taskId={openTask.id}
          siblings={tasks.filter((t) => columnOf(t) === openTask.date)}
          date={openTask.date}
          onSelect={(id) => setOpenTask({ id, date: openTask.date })}
          onClose={() => setOpenTask(null)}
          onChanged={refreshAll}
        />
      )}
    </div>
  );
}

function Column({
  date, isToday, highlight, open, done, progress, total, starts, loading, onOpen,
  onAdd, onToggle, onDelete, onEstimate, onPriority, onDragStart, onDragOver, onDrop,
}: {
  date: string;
  isToday: boolean;
  highlight: boolean;
  open: Task[];
  done: Task[];
  progress: number;
  total: number;
  starts: Map<string, number>;
  onOpen: (t: Task) => void;
  loading: boolean;
  onAdd: (date: string, input: string) => Promise<boolean>;
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
  onEstimate: (t: Task) => void;
  onPriority: (t: Task) => void;
  onDragStart: (id: string) => void;
  onDragOver: () => void;
  onDrop: () => void;
}) {
  const [input, setInput] = useState("");
  const d = parseISO(date);

  return (
    <section
      className="w-[280px] flex-shrink-0 flex flex-col min-h-0 rounded-md transition-colors"
      style={{ background: highlight ? "rgba(74,158,255,0.06)" : "transparent" }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
    >
      <header className="px-1 pt-1">
        <h2 className="text-lg font-bold leading-tight" style={{ color: isToday ? "var(--accent-blue)" : "var(--text-primary)" }}>
          {format(d, "EEEE")}
        </h2>
        <p className="text-sm text-text-muted">{format(d, "MMMM d")}</p>
        <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
          <div className="h-full" style={{ width: `${progress * 100}%`, background: "var(--accent-green)" }} />
        </div>
      </header>

      <form
        className="mt-3 flex items-center gap-2 px-3 h-10 rounded-[3px]"
        style={{ background: "var(--bg-elevated)" }}
        onSubmit={async (e) => {
          e.preventDefault();
          const v = input;
          setInput("");
          if (!(await onAdd(date, v))) setInput(v);
        }}
      >
        <Plus size={15} className="text-text-muted flex-shrink-0" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Add task"
          aria-label={`Add task on ${format(d, "EEEE")}`}
          className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        {total > 0 && (
          <span className="text-xs font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}>
            {fmtDuration(total)}
          </span>
        )}
      </form>

      <div className="flex-1 overflow-y-auto mt-2 pr-1 space-y-2 pb-4">
        {loading && open.length === 0 && done.length === 0 ? null : (
          <>
            {open.map((t) => (
              <Card key={t.id} task={t} date={date} startMin={starts.get(t.id)} onOpen={onOpen} onToggle={onToggle} onDelete={onDelete} onEstimate={onEstimate} onPriority={onPriority} onDragStart={onDragStart} />
            ))}
            {done.map((t) => (
              <Card key={t.id} task={t} date={date} startMin={starts.get(t.id)} onOpen={onOpen} onToggle={onToggle} onDelete={onDelete} onEstimate={onEstimate} onPriority={onPriority} onDragStart={onDragStart} />
            ))}
          </>
        )}
      </div>
    </section>
  );
}

function Card({
  task, date, startMin, onOpen, onToggle, onDelete, onEstimate, onPriority, onDragStart,
}: {
  task: Task;
  date: string;
  startMin?: number;
  onOpen: (t: Task) => void;
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
  onEstimate: (t: Task) => void;
  onPriority: (t: Task) => void;
  onDragStart: (id: string) => void;
}) {
  const done = !!task.completed_at;
  const overdue = !done && !!task.due_date && task.due_date < date;
  return (
    <article
      draggable={!done}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", task.id);
        onDragStart(task.id);
      }}
      className="group relative rounded-[3px] px-3 pt-2 pb-2.5 cursor-grab active:cursor-grabbing hover:brightness-110 transition"
      style={{ background: "var(--bg-elevated)" }}
    >
      <div className="flex items-center justify-between h-4 text-[11px] text-text-dim">
        <span>{!done && startMin !== undefined ? fmtClock(startMin) : ""}</span>
        {!done ? <EstimatePill minutes={task.estimate_minutes} onClick={() => onEstimate(task)} /> : null}
      </div>

      <p
        onClick={() => onOpen(task)}
        className="mt-1 text-[15px] font-medium leading-snug break-words cursor-pointer"
        style={{
          color: done ? "var(--text-dim)" : "var(--text-primary)",
          textDecoration: done ? "line-through" : "none",
        }}
      >
        {task.title}
      </p>

      <div className="flex items-center gap-2 mt-2.5">
        <CheckCircle done={done} onClick={() => onToggle(task)} size={16} />
        {!done && task.priority > 0 ? (
          <button
            onClick={() => onPriority(task)}
            className="flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded"
            style={{ background: "rgba(154,124,245,0.18)", color: "var(--accent-purple)" }}
            title="Remove priority"
          >
            <Flag size={10} fill="currentColor" /> Priority
          </button>
        ) : !done ? (
          <button
            onClick={() => onPriority(task)}
            className="opacity-0 group-hover:opacity-100 text-text-dim hover:text-accent-purple transition-opacity"
            aria-label="Mark as priority"
            title="Mark as priority"
          >
            <Flag size={12} />
          </button>
        ) : null}
        {overdue && (
          <span className="text-[11px] font-semibold" style={{ color: "var(--accent-red)" }}>
            Overdue
          </span>
        )}
        <span className="flex-1" />
        {!done && (
          <button
            onClick={() => onDelete(task)}
            aria-label="Delete task"
            className="hidden group-hover:block text-xs text-text-dim hover:text-accent-red"
          >
            ✕
          </button>
        )}
        {task.tag && <Tag tag={task.tag} />}
      </div>
    </article>
  );
}
