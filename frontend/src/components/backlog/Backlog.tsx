"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Sun, Trash2 } from "lucide-react";

import { createTask, deleteTask, getBacklog, updateTask } from "../../lib/api";
import { DURATION_PRESETS, parseQuickAdd, todayIST } from "../../lib/planner";
import { useToast } from "../Toaster";
import TaskDetailModal from "../planner/TaskDetailModal";
import { CheckCircle, EstimatePill, Tag } from "../planner/TaskRow";
import type { Task } from "../../types";

export default function Backlog() {
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setTasks(await getBacklog());
    } catch {
      toast("Failed to load the backlog", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { title, tag, estimate } = parseQuickAdd(input);
    if (!title) return;
    const original = input;
    setInput("");
    try {
      await createTask({ title, tag, estimate_minutes: estimate, due_date: null });
      await load();
    } catch {
      setInput(original);
      toast("Failed to add task", "error");
    }
  };

  const act = async (fn: () => Promise<unknown>, failure: string) => {
    try {
      await fn();
    } catch {
      toast(failure, "error");
    }
    await load();
  };

  return (
    <div className="flex flex-col h-full" style={{ background: "var(--bg-base)" }}>
      <div className="h-14 flex-shrink-0" />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[640px] mx-auto px-6 pb-16 pt-2">
          <h1 className="text-[26px] font-bold leading-tight text-text-primary">Backlog</h1>
          <p className="text-[15px] text-text-muted mt-0.5">Tasks without a day. Pull them into one when you plan.</p>

          <form onSubmit={add} className="mt-5 flex items-center gap-3 px-3 h-11 rounded-md" style={{ background: "var(--bg-elevated)" }}>
            <Plus size={16} className="text-text-muted flex-shrink-0" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Add task to backlog"
              aria-label="Add task to backlog"
              className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </form>

          {loading ? (
            <p className="text-sm text-text-muted text-center py-12">Loading…</p>
          ) : tasks.length === 0 ? (
            <div className="text-center py-14">
              <p className="text-text-secondary font-medium">Your backlog is empty</p>
              <p className="text-sm text-text-muted mt-1">Capture ideas here without scheduling them.</p>
            </div>
          ) : (
            <div className="mt-2">
              {tasks.map((t) => (
                <div key={t.id} className="group flex items-center gap-3 px-3 h-10 mt-[2px] rounded-[3px]" style={{ background: "var(--bg-elevated)" }}>
                  <CheckCircle done={false} onClick={() => act(() => updateTask(t.id, { completed: true }), "Failed to update task")} />
                  <span onClick={() => setOpenId(t.id)} className="flex-1 min-w-0 truncate text-sm font-medium text-text-primary cursor-pointer">
                    {t.title}
                  </span>
                  <button
                    onClick={() => act(() => updateTask(t.id, { due_date: todayIST() }), "Failed to plan task")}
                    title="Plan for today"
                    className="hidden group-hover:flex items-center gap-1 text-xs text-text-muted hover:text-accent-blue transition-colors"
                  >
                    <Sun size={13} /> Today
                  </button>
                  <button
                    onClick={() => act(() => deleteTask(t.id), "Failed to delete task")}
                    aria-label="Delete task"
                    className="hidden group-hover:block p-1 rounded text-text-dim hover:text-accent-red transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                  {t.tag && <Tag tag={t.tag} />}
                  <EstimatePill
                    minutes={t.estimate_minutes}
                    onClick={() =>
                      act(
                        () => updateTask(t.id, { estimate_minutes: DURATION_PRESETS.find((p) => p > (t.estimate_minutes ?? 0)) ?? null }),
                        "Failed to update estimate"
                      )
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {openId && (
        <TaskDetailModal
          taskId={openId}
          siblings={tasks}
          date={todayIST()}
          onSelect={setOpenId}
          onClose={() => setOpenId(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}
