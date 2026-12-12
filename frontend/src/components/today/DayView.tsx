"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, CalendarDays, ChevronLeft, ChevronRight, Filter, Target } from "lucide-react";

import { addDaysStr, todayIST } from "../../lib/planner";
import DayTaskList from "../planner/DayTaskList";
import DayTimeline from "../planner/DayTimeline";
import { useDayData } from "../planner/useDayData";
import ObjectivesPanel from "./ObjectivesPanel";

export function NavButton({ children, label, onClick, disabled, wide }: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`h-6 ${wide ? "px-2 gap-1.5 text-xs font-semibold" : "w-6"} rounded flex items-center justify-center text-[#a0a0a0] hover:text-text-primary transition-colors disabled:opacity-60`}
      style={{ background: "#212123" }}
    >
      {children}
    </button>
  );
}

function RailLink({ href, label, active, children }: { href: string; label: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="w-8 h-8 rounded flex items-center justify-center transition-colors hover:text-text-primary"
      style={{ color: active ? "#e6e6e6" : "#7c7c7c", background: active ? "#212123" : "transparent" }}
    >
      {children}
    </Link>
  );
}

export default function DayView() {
  const [date, setDate] = useState<string>(todayIST());
  const day = useDayData(date);
  const isToday = date === todayIST();

  return (
    <div className="flex flex-col h-full">
      <div className="h-[45px] flex items-center gap-2 px-[10px] flex-shrink-0">
        <NavButton label="Previous day" onClick={() => setDate(addDaysStr(date, -1))}>
          <ChevronLeft size={14} />
        </NavButton>
        <NavButton label="Next day" onClick={() => setDate(addDaysStr(date, 1))}>
          <ChevronRight size={14} />
        </NavButton>
        <NavButton label="Go to today" wide disabled={isToday} onClick={() => setDate(todayIST())}>
          <CalendarDays size={12} /> Today
        </NavButton>
        <span className="h-6 px-2 rounded flex items-center gap-1.5 text-xs font-semibold text-[#a0a0a0]" style={{ background: "#212123" }}>
          <Filter size={12} /> Filter
        </span>
        <span className="ml-auto w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center mr-2" style={{ background: "#e5533d", color: "#fff" }}>
          T
        </span>
      </div>

      <div className="flex-1 min-h-0 flex">
        <ObjectivesPanel date={date} />

        <div className="flex-1 min-w-0 overflow-y-auto">
          <div className="max-w-[691px] pl-[68px] pr-[20px] pb-16 pt-[10px]">
            <DayTaskList date={date} day={day} />
          </div>
        </div>

        <aside className="hidden lg:flex flex-shrink-0 w-[321px]" style={{ borderLeft: "1px solid var(--border-subtle)" }}>
          <div className="flex-1 min-w-0 flex flex-col">
            <DayTimeline date={date} blocks={[...day.eventBlocks, ...day.taskBlocks]} />
          </div>
          <div className="w-12 flex-shrink-0 flex flex-col items-center gap-1 pt-2" style={{ borderLeft: "1px solid var(--border-subtle)" }}>
            <RailLink href="/today" label="Calendar" active>
              <CalendarDays size={16} />
            </RailLink>
            <RailLink href="/week" label="This week">
              <Target size={16} />
            </RailLink>
            <RailLink href="/backlog" label="Backlog">
              <Archive size={16} />
            </RailLink>
          </div>
        </aside>
      </div>
    </div>
  );
}
