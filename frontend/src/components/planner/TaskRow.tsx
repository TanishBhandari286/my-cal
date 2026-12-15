"use client";

import { Check, Trash2 } from "lucide-react";

import { fmtClock, fmtDuration } from "../../lib/planner";
import type { Task } from "../../types";

export interface TaskActions {
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
  onPriority: (t: Task) => void;
  onEstimate: (t: Task) => void;
  onBacklog?: (t: Task) => void;
  onOpen?: (t: Task) => void;
}

export interface DragProps {
  dragging?: boolean;
  dropTarget?: "above" | "below" | null;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}

export function TaskRow({
  task,
  date,
  startMin,
  showTime = true,
  onToggle,
  onDelete,
  onPriority,
  onEstimate,
  onBacklog,
  onOpen,
  dragging,
  dropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: TaskActions & DragProps & { task: Task; date: string; startMin?: number; showTime?: boolean }) {
  const done = !!task.completed_at;
  const overdue = !done && !!task.due_date && task.due_date < date;
  return (
    <div
      className="group relative flex items-center"
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      style={{
        opacity: dragging ? 0.4 : 1,
        boxShadow:
          dropTarget === "above" ? "0 -2px 0 0 #f2a93b" : dropTarget === "below" ? "0 2px 0 0 #f2a93b" : undefined,
        cursor: onDragStart ? "grab" : undefined,
      }}
    >
      {/* start-time gutter */}
      {showTime && (
        <span className="absolute -left-[56px] w-10 text-right text-[10px] font-semibold text-text-dim select-none hidden xl:block">
          {startMin !== undefined ? fmtClock(startMin) : ""}
        </span>
      )}

      <div
        className="flex-1 min-w-0 flex items-center gap-3 px-3 h-10 mt-[2px] rounded-[3px]"
        style={{ background: "var(--bg-elevated)" }}
      >
        <CheckCircle done={done} onClick={() => onToggle(task)} />

        <span
          onClick={() => onOpen?.(task)}
          className={`flex-1 min-w-0 truncate text-sm font-medium ${onOpen ? "cursor-pointer" : ""}`}
          style={{
            color: done ? "var(--text-dim)" : "var(--text-primary)",
            textDecoration: done ? "line-through" : "none",
          }}
        >
          {task.title}
        </span>

        {overdue && (
          <span className="text-[11px] font-semibold" style={{ color: "var(--accent-red)" }}>
            Overdue
          </span>
        )}

        {!done && (
          <button
            onClick={() => onDelete(task)}
            aria-label="Delete task"
            className="hidden group-hover:block p-1 rounded text-text-dim hover:text-accent-red transition-colors"
          >
            <Trash2 size={14} />
          </button>
        )}

        {!done && (
          <button
            onClick={() => onPriority(task)}
            aria-label="Toggle priority"
            title={task.priority > 0 ? "Priority" : "Mark as priority"}
            className={`h-4 px-2 rounded-full text-[10px] font-semibold transition-opacity ${task.priority > 0 ? "" : "opacity-0 group-hover:opacity-100"}`}
            style={{ background: "#3c3457", color: "#a382ff" }}
          >
            Priority
          </button>
        )}

        {!done && onBacklog && (
          <button
            onClick={() => onBacklog(task)}
            aria-label="Move to backlog"
            title="Move to backlog"
            className="h-4 px-2 rounded-full text-[10px] font-semibold transition-opacity opacity-0 group-hover:opacity-100"
            style={{ background: "#2a2a2d", color: "#a0a0a0" }}
          >
            Backlog
          </button>
        )}

        {task.tag && <Tag tag={task.tag} />}

        {!done && <EstimatePill minutes={task.estimate_minutes} onClick={() => onEstimate(task)} />}
      </div>
    </div>
  );
}

export function CheckCircle({ done, onClick, size = 18 }: { done: boolean; onClick: () => void; size?: number }) {
  return (
    <button
      onClick={onClick}
      aria-label={done ? "Mark as not done" : "Mark as done"}
      className="rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
      style={{
        width: size,
        height: size,
        border: `1.5px solid ${done ? "var(--accent-green)" : "var(--text-dim)"}`,
        background: done ? "var(--accent-green)" : "transparent",
      }}
    >
      {done && <Check size={size - 7} strokeWidth={3} style={{ color: "#08090a" }} />}
    </button>
  );
}

export function Tag({ tag }: { tag: string }) {
  return (
    <span className="flex items-center text-[13px] font-medium whitespace-nowrap" style={{ color: "#a0a0a0" }}>
      <span className="font-bold mr-0.5 text-[15px]" style={{ color: "var(--accent-orange)" }}>
        #
      </span>
      {tag}
    </span>
  );
}

export function EstimatePill({ minutes, onClick }: { minutes?: number | null; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      title="Click to change estimate"
      className="text-[10px] font-semibold px-1.5 h-[18px] rounded min-w-[34px] text-center transition-colors hover:brightness-125"
      style={{ background: "#2a2a2d", color: minutes ? "#a0a0a0" : "var(--text-dim)" }}
    >
      {minutes ? fmtDuration(minutes) : "–:––"}
    </button>
  );
}
