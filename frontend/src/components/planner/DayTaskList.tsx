"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Plus } from "lucide-react";

import { createTask, deleteTask, updateTask } from "../../lib/api";
import { DURATION_PRESETS, fmtDuration, parseQuickAdd } from "../../lib/planner";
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
  const { tasks, setTasks, loading, load, open, done, starts, totalEstimate, progress } = day;
  const [input, setInput] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const parsed = parseISO(date);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { title, tag, estimate } = parseQuickAdd(input);
    if (!title) return;
    const original = input;
    setInput("");
    try {
      await createTask({ title, tag, estimate_minutes: estimate, due_date: date });
      await load();
    } catch {
      setInput(original);
      toast("Failed to add task", "error");
    }
  };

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
        onSubmit={add}
        className="mt-[13px] flex items-center gap-3 px-3 h-[34px] rounded-[3px]"
        style={{ background: "var(--bg-elevated)" }}
      >
        <Plus size={16} className="text-text-muted flex-shrink-0" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setInput("")}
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

      {loading ? (
        <p className="text-sm text-text-muted text-center py-12">Loading…</p>
      ) : tasks.length === 0 ? (
        <div className="text-center py-14">
          <p className="text-text-secondary font-medium">Nothing planned</p>
          <p className="text-sm text-text-muted mt-1">Add a task above to plan your day.</p>
        </div>
      ) : (
        <div className="mt-2">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} date={date} startMin={starts.get(t.id)} showTime={large} {...actions} />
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
