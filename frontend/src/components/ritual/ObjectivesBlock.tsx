"use client";

import { useCallback, useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { Plus, Trash2 } from "lucide-react";

import { createObjective, deleteObjective, getObjectives, updateObjective } from "../../lib/api";
import { addDaysStr } from "../../lib/planner";
import { useToast } from "../Toaster";
import { CheckCircle } from "../planner/TaskRow";
import type { Objective } from "../../types";

/** Objectives for one week: editable (ritual step) or read-only (review panel). */
export default function ObjectivesBlock({
  weekStart,
  heading,
  editable = true,
  onChange,
}: {
  weekStart: string;
  heading?: string;
  editable?: boolean;
  onChange?: (objectives: Objective[]) => void;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<Objective[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");

  const load = useCallback(async () => {
    try {
      const o = await getObjectives(weekStart);
      setItems(o);
      onChange?.(o);
    } catch {
      toast("Failed to load objectives", "error");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const done = items.filter((o) => o.completed_at).length;
  const progress = items.length ? done / items.length : 0;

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

  return (
    <div>
      {heading && (
        <>
          <h2 className="text-[26px] font-bold leading-tight text-text-primary">{heading}</h2>
          <p className="text-[15px] text-text-muted mt-0.5">
            {format(parseISO(weekStart), "MMMM d")} – {format(parseISO(addDaysStr(weekStart, 6)), "MMMM d")}
          </p>
          <div className="mt-4 h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${progress * 100}%`, background: "var(--accent-green)" }} />
          </div>
        </>
      )}

      {editable && (
        <form onSubmit={add} className="mt-5 flex items-center gap-3 px-3 h-11 rounded-md" style={{ background: "var(--bg-elevated)" }}>
          <Plus size={16} className="text-text-muted flex-shrink-0" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add objective"
            aria-label="Add objective"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </form>
      )}

      {loading ? null : items.length === 0 ? (
        <p className={`text-sm text-text-muted ${editable ? "text-center py-10" : "mt-4"}`}>No objectives for this week.</p>
      ) : (
        <div className="mt-2">
          {items.map((o) => {
            const isDone = !!o.completed_at;
            return (
              <div key={o.id} className="group flex items-center gap-3 px-3 h-10 mt-[2px] rounded-[3px]" style={{ background: "var(--bg-elevated)" }}>
                <CheckCircle
                  done={isDone}
                  onClick={async () => {
                    if (!editable) return;
                    await updateObjective(o.id, { completed: !isDone });
                    await load();
                  }}
                />
                <span
                  className="flex-1 min-w-0 truncate text-sm font-medium"
                  style={{ color: isDone ? "var(--text-dim)" : "var(--text-primary)", textDecoration: isDone ? "line-through" : "none" }}
                >
                  {o.title}
                </span>
                {editable && (
                  <button
                    onClick={async () => {
                      await deleteObjective(o.id);
                      await load();
                    }}
                    aria-label="Delete objective"
                    className="hidden group-hover:block p-1 rounded text-text-dim hover:text-accent-red"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
