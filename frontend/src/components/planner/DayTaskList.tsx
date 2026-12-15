"use client";

import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { Plus, Video } from "lucide-react";

import { applyPlan, createTask, deleteTask, updateTask } from "../../lib/api";
import { DURATION_PRESETS, fmtClock, fmtDuration, minutesOfDayIST, parseQuickAdd } from "../../lib/planner";
import { useToast } from "../Toaster";
import { TaskRow } from "./TaskRow";
import TaskDetailModal from "./TaskDetailModal";
import type { DayData } from "./useDayData";
import type { Task } from "../../types";

/** Heading, progress bar, quick-add and the task list for one day. */
export default function DayTaskList({
  date, day, large = true, title, subtitle,
}: { date: string; day: DayData; large?: boolean; title?: string; subtitle?: string }) {
  const { toast } = useToast();
  const { tasks, setTasks, events, loading, load, open, done, starts, totalEstimate, progress } = day;
  const meetings = [...events].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const [input, setInput] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const parsed = parseISO(date);

  // A typed task waits here while we ask how long it takes and when to do it.
  const [pending, setPending] = useState<{ title: string; tag: string | null } | null>(null);
  const [mins, setMins] = useState<number>(60);
  const [when, setWhen] = useState<string | null>(date);

  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    const { title, tag, estimate } = parseQuickAdd(input);
    if (!title) return;
    setPending({ title, tag });
    setMins(estimate ?? 60);
    setWhen(date);
  };

  const cancel = () => setPending(null);

  const add = async () => {
    if (!pending) return;
    const { title, tag } = pending;
    const original = input;
    setPending(null);
    setInput("");
    try {
      await createTask({ title, tag, estimate_minutes: mins, due_date: when });
      await load();
    } catch {
      setInput(original);
      toast("Failed to add task", "error");
    }
  };

  // drag and drop to reorder the open tasks
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; pos: "above" | "below" } | null>(null);

  const dragEnd = () => {
    setDragId(null);
    setOver(null);
  };

  const drop = async (targetId: string) => {
    const from = dragId;
    const pos = over?.pos ?? "above";
    dragEnd();
    if (!from || from === targetId) return;
    const ids = open.map((t) => t.id).filter((id) => id !== from);
    const at = ids.indexOf(targetId) + (pos === "below" ? 1 : 0);
    ids.splice(at, 0, from);
    const rank = new Map(ids.map((id, i) => [id, i + 1]));
    setTasks((prev) => {
      const moved = prev.filter((t) => rank.has(t.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
      const rest = prev.filter((t) => !rank.has(t.id));
      return [...moved.map((t) => ({ ...t, position: rank.get(t.id)! })), ...rest];
    });
    try {
      await applyPlan({ date, order: ids, defer: [], pull: [], estimates: [] });
    } catch {
      toast("Couldn't save the new order", "error");
    }
    await load();
  };

  const dragProps = (t: Task) => ({
    dragging: dragId === t.id,
    dropTarget: dragId && over?.id === t.id && dragId !== t.id ? over.pos : null,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", t.id);
      setDragId(t.id);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!dragId) return;
      e.preventDefault();
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const pos = e.clientY < r.top + r.height / 2 ? "above" : "below";
      setOver((o) => (o?.id === t.id && o.pos === pos ? o : { id: t.id, pos }));
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      drop(t.id);
    },
    onDragEnd: dragEnd,
  });

  const patch = (id: string, change: Partial<Task>) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...change } : t)));

  const toggle = async (task: Task) => {
    const completed = !task.completed_at;
    patch(task.id, { completed_at: completed ? new Date().toISOString() : null });
    try {
      await updateTask(task.id, { completed });
    } catch {
      toast("Failed to update task", "error");
    }
    await load();
  };

  const remove = async (task: Task) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      await deleteTask(task.id);
    } catch {
      toast("Failed to delete task", "error");
      await load();
    }
  };

  const priority = async (task: Task) => {
    const next = task.priority > 0 ? 0 : 3;
    patch(task.id, { priority: next });
    try {
      await updateTask(task.id, { priority: next });
    } catch {
      await load();
    }
  };

  const backlog = async (task: Task) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      await updateTask(task.id, { due_date: null });
      toast("Moved to backlog", "success");
    } catch {
      toast("Failed to move task", "error");
    }
    await load();
  };

  const estimate = async (task: Task) => {
    const cur = task.estimate_minutes ?? 0;
    const next = DURATION_PRESETS.find((p) => p > cur) ?? null;
    patch(task.id, { estimate_minutes: next });
    try {
      await updateTask(task.id, { estimate_minutes: next });
    } catch {
      await load();
    }
  };

  const actions = {
    onToggle: toggle,
    onDelete: remove,
    onPriority: priority,
    onEstimate: estimate,
    onBacklog: backlog,
    onOpen: (t: Task) => setOpenId(t.id),
  };

  return (
    <div>
      <h1 className={`${large ? "text-[20px]" : "text-xl"} font-semibold leading-tight text-text-primary`}>
        {title ?? format(parsed, "EEEE")}
      </h1>
      <p className={`${large ? "text-[14px] font-medium" : "text-sm"} text-text-primary mt-0.5 ${subtitle ? "italic" : ""}`}>{subtitle ?? format(parsed, "MMMM d")}</p>

      <div className="mt-[11px] h-2 rounded-full overflow-hidden" style={{ background: "#212123" }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${progress * 100}%`, background: "#4dcd7d" }}
        />
      </div>

      <form
        onSubmit={ask}
        className="mt-[13px] flex items-center gap-3 px-3 h-[34px] rounded-[3px]"
        style={{ background: "var(--bg-elevated)" }}
      >
        <Plus size={16} className="text-text-muted flex-shrink-0" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setInput("")}
          disabled={!!pending}
          placeholder="Add task"
          className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          aria-label="Add task"
        />
        {totalEstimate > 0 && (
          <span
            className="text-xs font-semibold px-1.5 py-0.5 rounded"
            style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}
            title="Total planned time"
          >
            {fmtDuration(totalEstimate)}
          </span>
        )}
      </form>

      {pending && (
        <WhenPanel
          title={pending.title}
          date={date}
          mins={mins}
          when={when}
          onMins={setMins}
          onWhen={setWhen}
          onAdd={add}
          onCancel={cancel}
        />
      )}

      {meetings.length > 0 && (
        <div className="mt-2">
          {meetings.map((e) => (
            <div
              key={e.id}
              className="mt-[2px] flex items-center gap-3 px-3 h-10 rounded-[3px]"
              style={{ background: "var(--bg-elevated)", borderLeft: `3px solid ${e.color || "#4a9eff"}` }}
            >
              <Video size={15} className="flex-shrink-0" style={{ color: e.color || "#4a9eff" }} />
              <span className="flex-1 min-w-0 truncate text-sm font-medium text-text-primary">{e.title}</span>
              <span className="text-xs font-semibold text-text-muted whitespace-nowrap">
                {fmtClock(minutesOfDayIST(e.start_time))} – {fmtClock(minutesOfDayIST(e.end_time))}
              </span>
              {e.meet_link && (
                <a
                  href={e.meet_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-5 px-2.5 rounded-full text-[11px] font-bold flex items-center"
                  style={{ background: "#f2a93b", color: "#1a1208" }}
                >
                  Join
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-text-muted text-center py-12">Loading…</p>
      ) : tasks.length === 0 && meetings.length === 0 ? (
        <div className="text-center py-14">
          <p className="text-text-secondary font-medium">Nothing planned</p>
          <p className="text-sm text-text-muted mt-1">Add a task above to plan your day.</p>
        </div>
      ) : (
        <div className="mt-2">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} date={date} startMin={starts.get(t.id)} showTime={large} {...actions} {...dragProps(t)} />
          ))}
          {done.length > 0 && (
            <>
              <div className="mt-5" />
              {done.map((t) => (
                <TaskRow key={t.id} task={t} date={date} {...actions} />
              ))}
            </>
          )}
        </div>
      )}
      {openId && (
        <TaskDetailModal
          taskId={openId}
          siblings={tasks}
          date={date}
          onSelect={setOpenId}
          onClose={() => setOpenId(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}

function WhenPanel({
  title, date, mins, when, onMins, onWhen, onAdd, onCancel,
}: {
  title: string;
  date: string;
  mins: number;
  when: string | null;
  onMins: (m: number) => void;
  onWhen: (d: string | null) => void;
  onAdd: () => void;
  onCancel: () => void;
}) {
  const base = parseISO(date);
  const day = (n: number) => format(addDays(base, n), "yyyy-MM-dd");
  const today = format(new Date(), "yyyy-MM-dd");
  const name = (n: number) => {
    const d = day(n);
    if (d === today) return "Today";
    if (d === format(addDays(new Date(), 1), "yyyy-MM-dd")) return "Tomorrow";
    return format(addDays(base, n), "EEE d");
  };
  const quick = [0, 1, 2].map((n) => ({ label: name(n), value: day(n) }));
  const isQuick = when === null || quick.some((q) => q.value === when);
  const chip = (on: boolean) => ({
    background: on ? "linear-gradient(180deg,#ffbe4d,#f58a3a)" : "#212123",
    color: on ? "#1a1208" : "var(--text-secondary)",
  });

  return (
    <div
      className="mt-2 rounded-[6px] p-3 animate-fade-in"
      style={{ background: "var(--bg-elevated)" }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
        if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "INPUT") onAdd();
      }}
    >
      <p className="text-[13px] font-semibold text-text-primary truncate">{title}</p>

      <p className="text-xs text-text-muted mt-3 mb-1.5">How long will it take?</p>
      <div className="flex flex-wrap gap-1.5">
        {DURATION_PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onMins(m)}
            className="h-7 px-2.5 rounded text-xs font-semibold"
            style={chip(mins === m)}
          >
            {fmtDuration(m)}
          </button>
        ))}
      </div>

      <p className="text-xs text-text-muted mt-3 mb-1.5">When will you do it?</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {quick.map((q) => (
          <button
            key={q.value}
            type="button"
            onClick={() => onWhen(q.value)}
            className="h-7 px-2.5 rounded text-xs font-semibold"
            style={chip(when === q.value)}
          >
            {q.label}
          </button>
        ))}
        <input
          type="date"
          value={when && !isQuick ? when : ""}
          onChange={(e) => e.target.value && onWhen(e.target.value)}
          aria-label="Pick a date"
          className="h-7 px-2 rounded text-xs font-semibold bg-transparent focus:outline-none"
          style={{ ...(when && !isQuick ? chip(true) : chip(false)), colorScheme: "dark" }}
        />
        <button
          type="button"
          onClick={() => onWhen(null)}
          className="h-7 px-2.5 rounded text-xs font-semibold"
          style={chip(when === null)}
        >
          Someday
        </button>
      </div>

      <div className="flex gap-2 mt-4">
        <button
          type="button"
          onClick={onAdd}
          autoFocus
          className="h-8 px-3.5 rounded text-sm font-bold"
          style={{ background: "linear-gradient(180deg,#ffbe4d,#f58a3a)", color: "#1a1208" }}
        >
          Add task
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-8 px-3.5 rounded text-sm font-medium text-text-secondary hover:text-text-primary transition-colors"
          style={{ border: "1px solid var(--border)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
