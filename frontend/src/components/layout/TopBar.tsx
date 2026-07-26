"use client";

import { Download } from "lucide-react";
import { useToast } from "../Toaster";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function TopBar({ children }: { children?: React.ReactNode }) {
  const { toast } = useToast();

  const handleExport = async () => {
    try {
      const res = await fetch(`${API_URL}/api/events/export/ical`);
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
      className="h-16 flex items-center justify-between px-5 flex-shrink-0"
      style={{
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      {/* Left slot — nav controls from CalendarView */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {children}
      </div>

      {/* Right — Export */}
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
    </div>
  );
}
