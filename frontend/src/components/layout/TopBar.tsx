"use client";

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Download, Search, X } from "lucide-react";
import { useToast } from "../Toaster";
import { getEvents } from "../../lib/api";
import type { Event } from "../../types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Props {
  children?: React.ReactNode;
  onSelectEvent?: (event: Event) => void;
  /** Skip the calendar-event search box and .ics export button — for pages
   * (like Contacts) that just want the shared header chrome around their
   * own actions, not calendar-specific tools that don't apply there. */
  minimal?: boolean;
}

export default function TopBar({ children, onSelectEvent, minimal = false }: Props) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Event[]>([]);
  const [open, setOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults([]); return; }
    const t = setTimeout(() => {
      getEvents(undefined, undefined, q)
        .then((data) => setResults(data.slice(0, 8)))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (event: Event) => {
    onSelectEvent?.(event);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  const handleExport = async () => {
    try {
      const res = await fetch(`${API_URL}/api/events/export/ical`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Export failed with ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "calendar.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("Calendar exported as .ics", "success");
    } catch {
      toast("Failed to export calendar", "error");
    }
  };

  return (
    <div
      className="flex flex-col gap-2 px-4 py-3 md:h-16 md:flex-row md:items-center md:justify-between md:gap-0 md:px-5 md:py-0 flex-shrink-0"
      style={{
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      {/* Left slot — nav controls from CalendarView */}
      <div className="flex items-center gap-3 min-w-0 flex-wrap md:flex-1 md:flex-nowrap">
        {children}
      </div>

      {/* Center — event search */}
      {!minimal && (
      <div ref={searchBoxRef} className="relative flex-shrink-0 w-full md:w-[260px] md:mx-3">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: "var(--text-dim)" }}
        />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search events..."
          className="w-full text-sm rounded-lg outline-none"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
            padding: "8px 10px 8px 32px",
          }}
        />
        {query && (
          <button
            onClick={() => { setQuery(""); setResults([]); }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-dim)" }}
          >
            <X size={13} />
          </button>
        )}

        {open && query.trim() && (
          <div
            className="absolute top-full left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              boxShadow: "0 12px 32px rgba(0,0,0,0.4)",
              maxHeight: "320px",
              overflowY: "auto",
            }}
          >
            {results.length === 0 ? (
              <p className="text-xs px-4 py-3" style={{ color: "var(--text-dim)" }}>No events found</p>
            ) : (
              results.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => handleSelect(ev)}
                  className="w-full text-left px-4 py-2.5 transition-colors"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                    {ev.title}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                    {format(new Date(ev.start_time), "EEE, d MMM · h:mm a")}
                  </p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
      )}

      {/* Right — Export */}
      {!minimal && (
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all"
          style={{
            color: "var(--text-muted)",
            border: "1px solid var(--border)",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
            (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = "var(--text-muted)";
          }}
        >
          <Download size={14} />
          Export
        </button>
      </div>
      )}
    </div>
  );
}
