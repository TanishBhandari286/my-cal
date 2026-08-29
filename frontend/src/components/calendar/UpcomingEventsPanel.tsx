"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, format, isSameDay, isTomorrow } from "date-fns";
import { Check, X, ListChecks } from "lucide-react";
import { getEvents, setEventCompletion } from "../../lib/api";
import { useToast } from "../Toaster";
import type { CompletionStatus, Event } from "../../types";

function dayLabel(date: Date): string {
  if (isSameDay(date, new Date())) return "Today";
  if (isTomorrow(date)) return "Tomorrow";
  return format(date, "EEE, d MMM");
}

export default function UpcomingEventsPanel() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchUpcoming = useCallback(async () => {
    try {
      const now = new Date();
      // Look back far enough to catch events whose start time has already
      // passed but that are still "pending" — those must keep showing here
      // until the user actually ticks or crosses them, not just vanish once
      // their start time elapses.
      const data = await getEvents(addDays(now, -60).toISOString(), addDays(now, 30).toISOString());
      const upcoming = data
        .filter((e) => e.completion_status === "pending")
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
        .slice(0, 40);
      setEvents(upcoming);
    } catch {
      toast("Failed to load upcoming events", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchUpcoming();
  }, [fetchUpcoming]);

  const handleMark = async (event: Event, status: CompletionStatus) => {
    const next: CompletionStatus = event.completion_status === status ? "pending" : status;
    setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, completion_status: next } : e)));
    try {
      await setEventCompletion(event.id, next);
    } catch (err: any) {
      toast(err?.response?.data?.detail || "Failed to update event", "error");
      setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, completion_status: event.completion_status } : e)));
    }
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{
        background: "var(--bg-surface)",
        borderLeft: "1px solid var(--border-subtle)",
        width: "360px",
        flexShrink: 0,
      }}
    >
      <div
        className="flex items-center gap-2 px-4 py-3 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <ListChecks size={16} style={{ color: "var(--accent-primary)" }} />
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          Upcoming Events
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {loading && (
          <p className="text-xs px-2" style={{ color: "var(--text-dim)" }}>Loading…</p>
        )}

        {!loading && events.length === 0 && (
          <p className="text-xs px-2" style={{ color: "var(--text-dim)" }}>Nothing coming up.</p>
        )}

        {!loading &&
          (() => {
            let lastLabel = "";
            return events.map((event) => {
              const start = new Date(event.start_time);
              const label = dayLabel(start);
              const showDivider = label !== lastLabel;
              lastLabel = label;
              const status = event.completion_status;
              const color = event.color || "#818cf8";

              return (
                <div key={event.id}>
                  {showDivider && (
                    <p
                      className="text-xs font-semibold uppercase tracking-wider px-2 pt-3 pb-1.5"
                      style={{ color: "var(--text-dim)" }}
                    >
                      {label}
                    </p>
                  )}
                  <div
                    className="flex items-center gap-2 rounded-lg px-2 py-2 mb-1 transition-colors"
                    style={{
                      background: status !== "pending" ? "var(--bg-elevated)" : `${color}dd`,
                      border: status !== "pending" ? "1px solid var(--border-subtle)" : `1px solid ${color}`,
                      opacity: status !== "pending" ? 0.6 : 1,
                    }}
                  >
                    <div
                      className="w-1 h-8 rounded-full flex-shrink-0"
                      style={{ background: status !== "pending" ? color : "rgba(255,255,255,0.5)" }}
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm font-medium truncate"
                        style={{
                          color: status !== "pending" ? "var(--text-secondary)" : "#fff",
                          textDecoration: status === "completed" ? "line-through" : "none",
                        }}
                      >
                        {event.title}
                      </p>
                      <p
                        className="text-xs"
                        style={{ color: status !== "pending" ? "var(--text-dim)" : "rgba(255,255,255,0.8)" }}
                      >
                        {format(start, "h:mm a")}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => handleMark(event, "completed")}
                        title="Mark completed"
                        className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors border"
                        style={{
                          background: status === "completed" ? "rgba(52,211,153,0.18)" : "rgba(255,255,255,0.12)",
                          borderColor: status === "completed" ? "rgba(52,211,153,0.4)" : "rgba(255,255,255,0.25)",
                          color: status === "completed" ? "var(--accent-green)" : "#fff",
                        }}
                      >
                        <Check size={19} strokeWidth={2.5} />
                      </button>
                      <button
                        onClick={() => handleMark(event, "missed")}
                        title="Mark missed"
                        className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors border"
                        style={{
                          background: status === "missed" ? "rgba(248,113,113,0.18)" : "rgba(255,255,255,0.12)",
                          borderColor: status === "missed" ? "rgba(248,113,113,0.4)" : "rgba(255,255,255,0.25)",
                          color: status === "missed" ? "var(--accent-red)" : "#fff",
                        }}
                      >
                        <X size={19} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
      </div>
    </div>
  );
}
