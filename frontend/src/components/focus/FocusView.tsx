"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronsRight, Play, Plus, Square, Timer, X } from "lucide-react";

import {
  addSubtask, deleteSubtask, getDayTasks, getTask, startTimer, stopTimer, updateSubtask, updateTask,
} from "../../lib/api";
import { fmtDuration, fmtMinSec, todayIST } from "../../lib/planner";
import { useToast } from "../Toaster";
import Sidebar from "../layout/Sidebar";
import { CheckCircle } from "../planner/TaskRow";
import type { TaskDetail } from "../../types";

type Mode = "focus" | "pomodoro";

const fmtHMS = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export default function FocusView() {
  const { toast } = useToast();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [empty, setEmpty] = useState(false);
  const [mode, setMode] = useState<Mode>("focus");
  const [menu, setMenu] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [sub, setSub] = useState("");
  const [now, setNow] = useState(Date.now());

  // pomodoro
  const [sessionMin, setSessionMin] = useState(25);
  const [pomoStart, setPomoStart] = useState<number | null>(null);
  const finishedRef = useRef(false);

  const apply = (t: TaskDetail) => {
    setTask(t);
    setTitle(t.title);
    setNotes(t.notes ?? "");
  };

  const load = useCallback(async () => {
    const id = new URLSearchParams(window.location.search).get("task");
    try {
      if (id) {
        apply(await getTask(id));
        return;
      }
      const day = await getDayTasks(todayIST());
      const first = day.find((t) => !t.completed_at);
      if (!first) {
        setEmpty(true);
        return;
      }
      window.history.replaceState(null, "", `/focus?task=${first.id}`);
      apply(await getTask(first.id));
    } catch {
      toast("Failed to load task", "error");
      setEmpty(true);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const running = !!task?.timer_started_at;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const refreshTask = async () => {
    if (task) apply(await getTask(task.id));
  };

  const start = async () => {
    if (!task) return;
    try {
      await startTimer(task.id);
      finishedRef.current = false;
      if (mode === "pomodoro") setPomoStart(Date.now());
      setNow(Date.now());
      await refreshTask();
    } catch {
      toast("Failed to start timer", "error");
    }
  };

  const stop = useCallback(async () => {
    if (!task) return;
    try {
      await stopTimer(task.id);
      setPomoStart(null);
      await refreshTask();
    } catch {
      toast("Failed to stop timer", "error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, toast]);

  const actualSec =
    (task?.actual_seconds ?? 0) +
    (task?.timer_started_at ? Math.max(0, Math.floor((now - new Date(task.timer_started_at).getTime()) / 1000)) : 0);

  const remainingSec = pomoStart ? Math.max(0, sessionMin * 60 - Math.floor((now - pomoStart) / 1000)) : sessionMin * 60;

  // pomodoro finished
  useEffect(() => {
    if (mode === "pomodoro" && pomoStart && remainingSec === 0 && !finishedRef.current) {
      finishedRef.current = true;
      stop().then(() => toast("Pomodoro session complete", "success"));
    }
  }, [mode, pomoStart, remainingSec, stop, toast]);

  const save = async (body: Parameters<typeof updateTask>[1]) => {
    if (!task) return;
    try {
      await updateTask(task.id, body);
      await refreshTask();
    } catch {
      toast("Failed to save", "error");
    }
  };

  const addSub = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = sub.trim();
    if (!v || !task) return;
    setSub("");
    try {
      await addSubtask(task.id, v);
      await refreshTask();
    } catch {
      toast("Failed to add subtask", "error");
    }
  };

  const done = !!task?.completed_at;

  return (
    <div className="h-screen p-2" style={{ background: "var(--bg-sidebar)" }}>
    <div className="h-full overflow-y-auto rounded-lg" style={{ background: "#212123" }}>
      {menu && <Sidebar overlay onClose={() => setMenu(false)} />}

      {/* top bar */}
      <div className="h-[45px] flex items-center gap-2 px-4">
        <button
          onClick={() => setMenu(true)}
          aria-label="Open menu"
          className="w-8 h-8 flex items-center justify-center rounded text-text-muted hover:text-text-primary hover:bg-bg-panel transition-colors"
        >
          <ChevronsRight size={16} />
        </button>
        {(["focus", "pomodoro"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => !running && setMode(m)}
            className="flex items-center gap-1.5 h-7 px-2.5 rounded text-xs font-semibold transition-colors capitalize"
            style={{
              background: mode === m ? "var(--bg-panel)" : "transparent",
              color: mode === m ? "var(--text-primary)" : "var(--text-muted)",
              cursor: running ? "not-allowed" : "pointer",
            }}
            title={running ? "Stop the timer to switch modes" : `Enter ${m} mode`}
          >
            <Timer size={12} /> {m}
          </button>
        ))}
      </div>

      {empty ? (
        <div className="max-w-[760px] mx-auto pt-40 px-8 text-center">
          <p className="text-xl font-semibold text-text-secondary">Nothing to focus on</p>
          <p className="text-sm text-text-muted mt-1">Plan a task for today, then come back and press start.</p>
        </div>
      ) : !task ? (
        <p className="text-sm text-text-muted text-center pt-40">Loading…</p>
      ) : (
        <div className="w-[708px] max-w-full pt-[125px]" style={{ marginLeft: "max(32px, calc(50% - 450px))" }}>
          <div className="flex items-start gap-4">
            <div className="pt-3">
              <CheckCircle
                done={done}
                size={22}
                onClick={async () => {
                  if (running) await stop();
                  await save({ completed: !done });
                }}
              />
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title.trim() && title !== task.title && save({ title: title.trim() })}
              aria-label="Task title"
              className="flex-1 min-w-0 bg-transparent text-[32px] leading-tight font-semibold text-text-primary focus:outline-none"
            />

            {/* timer block */}
            <div className="flex items-center gap-5 flex-shrink-0 pt-2">
              {mode === "focus" ? (
                <>
                  <div className="text-center">
                    <p className="text-[8px] font-medium uppercase tracking-[0.5px] text-[#a0a0a0]">Actual</p>
                    <p className="text-2xl font-medium text-[#a0a0a0] tabular-nums">
                      {actualSec ? fmtMinSec(Math.floor(actualSec / 60) * 60 + (actualSec % 60)) : "--:--"}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[8px] font-medium uppercase tracking-[0.5px] text-[#a0a0a0]">Planned</p>
                    <p className="text-2xl font-medium text-[#a0a0a0] tabular-nums">
                      {task.estimate_minutes ? fmtDuration(task.estimate_minutes) : "-:--"}
                    </p>
                  </div>
                  <TimerButton running={running} color="#4dcd7d" onStart={start} onStop={stop} />
                </>
              ) : (
                <>
                  <div className="text-center">
                    <p className="text-[8px] font-medium uppercase tracking-[0.5px] text-[#a0a0a0]">Remaining</p>
                    <p className="text-2xl font-medium text-[#a0a0a0] tabular-nums">{fmtHMS(remainingSec)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[8px] font-medium uppercase tracking-[0.5px] text-[#a0a0a0]">Session</p>
                    <p className="text-2xl font-medium text-[#a0a0a0] tabular-nums">{fmtDuration(sessionMin)}</p>
                    <div className="flex justify-center gap-2 text-[10px] text-text-dim">
                      <button
                        disabled={running}
                        onClick={() => setSessionMin((m) => Math.min(120, m + 5))}
                        aria-label="Add 5 minutes"
                        className="hover:text-text-primary disabled:opacity-40"
                      >
                        ↑ 5
                      </button>
                      <button
                        disabled={running}
                        onClick={() => setSessionMin((m) => Math.max(5, m - 5))}
                        aria-label="Remove 5 minutes"
                        className="hover:text-text-primary disabled:opacity-40"
                      >
                        ↓ 5
                      </button>
                    </div>
                  </div>
                  <TimerButton running={running} color="var(--accent-blue)" onStart={start} onStop={stop} />
                </>
              )}
            </div>
          </div>

          {/* subtasks */}
          <div className="mt-3 pl-[2px] space-y-1">
            {task.subtasks.map((s) => (
              <div key={s.id} className="group flex items-center gap-[18px] h-8">
                <CheckCircle
                  done={!!s.completed_at}
                  size={16}
                  onClick={async () => {
                    await updateSubtask(s.id, { completed: !s.completed_at });
                    await refreshTask();
                  }}
                />
                <span
                  className="flex-1 text-[15px]"
                  style={{
                    color: s.completed_at ? "var(--text-dim)" : "var(--text-primary)",
                    textDecoration: s.completed_at ? "line-through" : "none",
                  }}
                >
                  {s.title}
                </span>
                <button
                  onClick={async () => {
                    await deleteSubtask(s.id);
                    await refreshTask();
                  }}
                  aria-label="Delete subtask"
                  className="hidden group-hover:block text-text-dim hover:text-accent-red"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            <form onSubmit={addSub} className="flex items-center gap-[18px] h-8">
              <Plus size={16} className="text-text-dim" />
              <input
                value={sub}
                onChange={(e) => setSub(e.target.value)}
                placeholder="Add subtask"
                aria-label="Add subtask"
                className="flex-1 bg-transparent text-base font-medium text-text-primary placeholder:text-[#7c7c7c] focus:outline-none"
              />
            </form>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== (task.notes ?? "") && save({ notes })}
            placeholder="Notes..."
            aria-label="Notes"
            rows={10}
            className="mt-8 ml-[34px] w-[calc(100%-34px)] bg-transparent text-base font-medium text-text-primary placeholder:text-[#7c7c7c] focus:outline-none resize-none"
          />
        </div>
      )}
    </div>
    </div>
  );
}

function TimerButton({
  running, color, onStart, onStop,
}: {
  running: boolean;
  color: string;
  onStart: () => void;
  onStop: () => void;
}) {
  return running ? (
    <button
      onClick={onStop}
      className="flex items-center gap-1.5 h-[26px] px-3 rounded text-[10px] font-semibold tracking-[0.5px]"
      style={{ border: `1px solid ${color}`, color }}
    >
      <Square size={11} fill="currentColor" /> STOP
    </button>
  ) : (
    <button
      onClick={onStart}
      className="flex items-center gap-1.5 h-[26px] px-3 rounded text-[10px] font-semibold tracking-[0.5px]"
      style={{ background: color, color: "#fff" }}
    >
      <Play size={10} /> START
    </button>
  );
}
