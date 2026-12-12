"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Target } from "lucide-react";

import { createObjective, getObjectives, updateObjective } from "../../lib/api";
import { weekStartOf } from "../../lib/planner";
import { CheckCircle } from "../planner/TaskRow";
import type { Objective } from "../../types";

/** Left context panel on Today: the week's objectives, with quick add. */
export default function ObjectivesPanel({ date }: { date: string }) {
  const weekStart = weekStartOf(date);
  const [items, setItems] = useState<Objective[]>([]);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");

  const load = useCallback(() => {
    getObjectives(weekStart).then(setItems).catch(() => setItems([]));
  }, [weekStart]);
  useEffect(load, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    setText("");
    setAdding(false);
    if (!title) return;
    try {
      await createObjective(title, weekStart);
    } finally {
      load();
    }
  };

  return (
    <div className="w-[220px] flex-shrink-0 pl-5 pr-3 pt-[110px] hidden lg:block">
      <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "#7c7c7c" }}>
        This week&apos;s objectives
      </p>
      {items.length === 0 ? (
        <div className="flex items-start gap-2 mt-3 text-[14px] font-medium" style={{ color: "#7c7c7c" }}>
          <Target size={14} className="mt-[3px] flex-shrink-0" />
          <span>No objectives for this week</span>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((o) => (
            <div key={o.id} className="flex items-start gap-2 text-[14px] font-medium text-text-primary">
              <span className="mt-[2px]">
                <CheckCircle
                  size={14}
                  done={!!o.completed_at}
                  onClick={() => updateObjective(o.id, { completed: !o.completed_at }).then(load)}
                />
              </span>
              <span style={{ textDecoration: o.completed_at ? "line-through" : "none", opacity: o.completed_at ? 0.5 : 1 }}>
                {o.title}
              </span>
            </div>
          ))}
        </div>
      )}
      {adding ? (
        <form onSubmit={add} className="mt-3">
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => !text && setAdding(false)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="Objective"
            className="w-full bg-transparent text-[14px] font-medium text-text-primary placeholder:text-text-muted focus:outline-none"
            aria-label="New objective"
          />
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-2 mt-3 text-[14px] font-medium hover:text-text-primary transition-colors"
          style={{ color: "#a0a0a0" }}
        >
          <Plus size={14} /> Add objective
        </button>
      )}
    </div>
  );
}
