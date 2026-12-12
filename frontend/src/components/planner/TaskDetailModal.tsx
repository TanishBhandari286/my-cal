"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Calendar as CalendarIcon, Flag, Maximize2, Play, Plus, Trash2, X } from "lucide-react";

import {
  addSubtask, deleteSubtask, deleteTask, getTask, updateSubtask, updateTask,
} from "../../lib/api";
import { DURATION_PRESETS, fmtDuration, fmtMinSec } from "../../lib/planner";
import { useToast } from "../Toaster";
import { CheckCircle } from "./TaskRow";
import type { Task, TaskDetail } from "../../types";

export default function TaskDetailModal({
  taskId,
  siblings,
  date,
  onSelect,
  onClose,
  onChanged,
}: {
  taskId: string;
  siblings: Task[];
  date: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [tag, setTag] = useState("");
  const [sub, setSub] = useState("");

  const load = useCallback(async () => {
    try {
      const t = await getTask(taskId);
      setTask(t);
      setTitle(t.title);
      setNotes(t.notes ?? "");
      setTag(t.tag ?? "");
    } catch {
      toast("Failed to load task", "error");
      onClose();
    }
  }, [taskId, toast, onClose]);

  useEffect(() => {
    setTask(null);
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async (body: Parameters<typeof updateTask>[1]) => {
    try {
      const t = await updateTask(taskId, body);
      setTask((prev) => (prev ? { ...prev, ...t } : prev));
      onChanged();
    } catch {
      toast("Failed to save", "error");
    }
  };

  const addSub = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = sub.trim();
    if (!v) return;
    setSub("");
    try {
      await addSubtask(taskId, v);
      await load();
    } catch {
      toast("Failed to add subtask", "error");
    }
  };

  const toggleSub = async (id: string, completed: boolean) => {
    try {
      await updateSubtask(id, { completed });
      await load();
    } catch {
      toast("Failed to update subtask", "error");
    }
  };

  const removeSub = async (id: string) => {
    try {
      await deleteSubtask(id);
      await load();
    } catch {
      toast("Failed to delete subtask", "error");
    }
  };

  const remove = async () => {
    try {
      await deleteTask(taskId);
      onChanged();
      onClose();
    } catch {
      toast("Failed to delete task", "error");
    }
  };

  const done = !!task?.completed_at;
  const est = task?.estimate_minutes ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" onClick={onClose} style={{ background: "rgba(0,0,0,0.6)" }}>
      <div
        className="w-full max-w-[1020px] h-[min(730px,92vh)] flex rounded-lg overflow-hidden"
        style={{ background: "var(--bg-elevated)", boxShadow: "var(--modal)" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Task details"
      >
        {/* Left: the day's tasks */}
        <div className="w-[320px] flex-shrink-0 flex flex-col" style={{ background: "var(--bg-sidebar)" }}>
          <div className="px-4 h-[60px] flex items-center justify-between" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <div>
              <p className="text-[15px] font-bold text-text-primary leading-tight">{format(parseISO(date), "EEEE")}</p>
              <p className="text-xs text-text-muted">{format(parseISO(date), "MMMM d")}</p>
            </div>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}>
              {fmtDuration(siblings.filter((t) => !t.completed_at).reduce((s, t) => s + (t.estimate_minutes ?? 0), 0))}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {siblings.map((t) => (
              <button
                key={t.id}
                onClick={() => onSelect(t.id)}
                className="w-full flex items-center gap-2 px-2 h-9 rounded text-left text-sm transition-colors"
                style={{
                  background: t.id === taskId ? "var(--bg-elevated)" : "transparent",
                  color: t.completed_at ? "var(--text-dim)" : "var(--text-primary)",
                  textDecoration: t.completed_at ? "line-through" : "none",
                }}
              >
                <span className="flex-1 truncate">{t.title}</span>
                {t.estimate_minutes ? (
                  <span className="text-[11px] font-semibold px-1 rounded" style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}>
                    {fmtDuration(t.estimate_minutes)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {/* Right: details */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="h-[60px] flex items-center gap-5 px-6 flex-shrink-0" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <label className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Channel</span>
              <span className="flex items-center text-sm text-text-primary">
                <span className="font-bold mr-0.5" style={{ color: "var(--accent-orange)" }}>#</span>
                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  onBlur={() => tag.trim().replace(/^#/, "") !== (task?.tag ?? "") && save({ tag: tag.trim() || null })}
                  placeholder="none"
                  className="bg-transparent w-24 focus:outline-none placeholder:text-text-dim"
                  aria-label="Channel"
                />
              </span>
            </label>

            <button
              onClick={() => task && save({ priority: task.priority > 0 ? 0 : 3 })}
              className="flex flex-col items-start"
              aria-label="Toggle priority"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Daily priority</span>
              <span
                className="flex items-center gap-1 text-sm font-medium"
                style={{ color: task && task.priority > 0 ? "var(--accent-purple)" : "var(--text-muted)" }}
              >
                <Flag size={14} fill={task && task.priority > 0 ? "currentColor" : "none"} />
                {task && task.priority > 0 ? "Priority" : "None"}
              </span>
            </button>

            <label className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Start</span>
              <span className="flex items-center gap-1 text-sm text-text-primary">
                <CalendarIcon size={13} className="text-text-muted" />
                <input
                  type="date"
                  value={task?.due_date ?? ""}
                  onChange={(e) => save({ due_date: e.target.value || null })}
                  className="bg-transparent focus:outline-none text-sm [color-scheme:dark]"
                  aria-label="Start date"
                />
              </span>
            </label>

            <span className="flex-1" />
            <button onClick={remove} aria-label="Delete task" className="p-1.5 rounded text-text-dim hover:text-accent-red transition-colors">
              <Trash2 size={16} />
            </button>
            <Link href={`/focus?task=${taskId}`} aria-label="Open in Focus" className="p-1.5 rounded text-text-dim hover:text-text-primary transition-colors">
              <Maximize2 size={16} />
            </Link>
            <button onClick={onClose} aria-label="Close" className="p-1.5 rounded text-text-dim hover:text-text-primary transition-colors">
              <X size={18} />
            </button>
          </div>

          {!task ? (
            <p className="text-sm text-text-muted text-center py-16">Loading…</p>
          ) : (
            <div className="flex-1 overflow-y-auto px-6 pt-6 pb-8">
              <div className="flex items-start gap-4">
                <div className="pt-2.5">
                  <CheckCircle
                    done={done}
                    size={22}
                    onClick={async () => {
                      await save({ completed: !done });
                      await load();
                    }}
                  />
                </div>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => title.trim() && title !== task.title && save({ title: title.trim() })}
                  className="flex-1 min-w-0 bg-transparent text-[26px] font-bold text-text-primary focus:outline-none"
                  aria-label="Task title"
                />
                <div className="flex items-center gap-5 flex-shrink-0 pt-1">
                  <Link
                    href={`/focus?task=${taskId}`}
                    className="flex items-center gap-1.5 h-8 px-3 rounded text-xs font-bold tracking-wide text-text-secondary hover:text-text-primary transition-colors"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <Play size={11} /> START
                  </Link>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Actual</p>
                    <p className="text-sm font-semibold text-text-secondary">
                      {task.actual_seconds ? fmtMinSec(task.actual_seconds) : "--:--"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-dim">Planned</p>
                    <button
                      onClick={() => save({ estimate_minutes: DURATION_PRESETS.find((p) => p > (est ?? 0)) ?? null })}
                      className="text-sm font-semibold text-text-primary hover:text-accent-blue transition-colors"
                      title="Click to change estimate"
                    >
                      {est ? fmtDuration(est) : "-:--"}
                    </button>
                  </div>
                </div>
              </div>

              {/* subtasks */}
              <div className="mt-4 pl-[38px] space-y-1">
                {task.subtasks.map((s) => (
                  <div key={s.id} className="group flex items-center gap-3 h-8">
                    <CheckCircle done={!!s.completed_at} size={16} onClick={() => toggleSub(s.id, !s.completed_at)} />
                    <span
                      className="flex-1 text-sm"
                      style={{
                        color: s.completed_at ? "var(--text-dim)" : "var(--text-primary)",
                        textDecoration: s.completed_at ? "line-through" : "none",
                      }}
                    >
                      {s.title}
                    </span>
                    <button
                      onClick={() => removeSub(s.id)}
                      aria-label="Delete subtask"
                      className="hidden group-hover:block text-text-dim hover:text-accent-red"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <form onSubmit={addSub} className="flex items-center gap-3 h-8">
                  <Plus size={16} className="text-text-dim" />
                  <input
                    value={sub}
                    onChange={(e) => setSub(e.target.value)}
                    placeholder="Add subtask"
                    aria-label="Add subtask"
                    className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                  />
                </form>
              </div>

              {/* notes */}
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => notes !== (task.notes ?? "") && save({ notes })}
                placeholder="Notes..."
                aria-label="Notes"
                rows={6}
                className="mt-6 ml-[38px] w-[calc(100%-38px)] bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none resize-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
