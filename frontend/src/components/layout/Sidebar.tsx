"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home, CalendarDays, Target, LayoutGrid, LogOut, Timer, Archive, Sunrise, BookOpen, ClipboardList, Check, Users,
  PanelLeftClose, PanelLeftOpen,
} from "lucide-react";
import { useSidebar } from "./SidebarContext";
import { logout } from "../../lib/auth";
import { getJournal } from "../../lib/api";
import { todayIST } from "../../lib/planner";

const main = [
  { href: "/today",    label: "Today",     icon: Home },
  { href: "/week",     label: "This week", icon: Target },
  { href: "/board",    label: "Board",     icon: LayoutGrid },
  { href: "/calendar", label: "Calendar",  icon: CalendarDays },
  { href: "/focus",    label: "Focus",     icon: Timer },
];

const daily = [{ href: "/ritual/plan", label: "Plan", icon: Sunrise }];

const weekly = [
  { href: "/ritual/weekly-plan",   label: "Plan",   icon: ClipboardList },
  { href: "/ritual/weekly-review", label: "Review", icon: BookOpen },
];

export default function Sidebar({ overlay = false, onClose }: { overlay?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { open: ctxOpen, toggle } = useSidebar();
  const open = overlay ? true : ctxOpen;
  const [planDone, setPlanDone] = useState(false);

  // the Daily Plan shows a check once today's plan is completed
  useEffect(() => {
    let cancelled = false;
    getJournal("daily_plan", todayIST())
      .then((e) => !cancelled && setPlanDone(!!e.completed_at))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const item = (href: string, label: string, Icon: typeof Home, extra?: React.ReactNode) => {
    const active = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        onClick={onClose}
        title={!open ? label : undefined}
        className="flex items-center rounded-md transition-colors"
        style={{
          gap: 12,
          padding: open ? "8px 10px" : "8px",
          justifyContent: open ? "flex-start" : "center",
          background: active ? "var(--bg-elevated)" : "transparent",
          color: active ? "var(--text-primary)" : "var(--text-muted)",
          fontWeight: 500,
          fontSize: 14,
        }}
        onMouseEnter={(e) => {
          if (!active) {
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
            (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
          }
        }}
        onMouseLeave={(e) => {
          if (!active) {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = "var(--text-muted)";
          }
        }}
      >
        <Icon size={17} strokeWidth={1.75} className="flex-shrink-0" />
        {open && <span className="whitespace-nowrap flex-1">{label}</span>}
        {open && extra}
      </Link>
    );
  };

  const section = (label: string) =>
    open ? (
      <p className="px-2.5 pt-5 pb-1 text-[11px] font-bold uppercase tracking-wider text-text-dim">{label}</p>
    ) : (
      <div className="my-3 mx-2" style={{ borderTop: "1px solid var(--border-subtle)" }} />
    );

  return (
    <>
      {open && (overlay || true) && (
        <div className={`fixed inset-0 z-30 bg-black/50 ${overlay ? "" : "lg:hidden"}`} onClick={overlay ? onClose : toggle} />
      )}

      <aside
        className="fixed left-0 top-0 h-screen z-40 flex flex-col overflow-hidden"
        style={{
          width: open ? "var(--sidebar-expanded)" : "var(--sidebar-collapsed)",
          background: "var(--bg-sidebar)",
          transition: "width 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <div className="flex items-center h-14 px-4 flex-shrink-0">
          {open ? (
            <span className="text-[15px] font-semibold whitespace-nowrap flex-1" style={{ color: "var(--text-primary)" }}>
              Tanish&apos;s Planner
            </span>
          ) : (
            <div
              className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold mx-auto"
              style={{ background: "var(--accent-blue)", color: "#08090a" }}
            >
              T
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 pt-1 overflow-y-auto overflow-x-hidden">
          <div className="space-y-0.5">{main.map((m) => item(m.href, m.label, m.icon))}</div>

          {section("Daily rituals")}
          <div className="space-y-0.5">
            {daily.map((m) =>
              item(
                m.href,
                m.label,
                m.icon,
                planDone ? <Check size={14} className="text-text-muted" aria-label="Done today" /> : null
              )
            )}
          </div>

          {section("Weekly rituals")}
          <div className="space-y-0.5">{weekly.map((m) => item(m.href, m.label, m.icon))}</div>

          <div className="mt-5 space-y-0.5">{item("/backlog", "Backlog", Archive)}{item("/contacts", "Contacts", Users)}</div>
        </nav>

        {!overlay && (
          <div className="px-3 py-3 space-y-0.5 flex-shrink-0">
            <button
              onClick={toggle}
              className="flex items-center rounded-md w-full transition-colors"
              style={{
                gap: 12,
                padding: open ? "8px 10px" : "8px",
                justifyContent: open ? "flex-start" : "center",
                color: "var(--text-dim)",
                fontSize: 13,
              }}
              title={open ? "Collapse" : "Expand"}
            >
              {open ? <PanelLeftClose size={16} strokeWidth={1.75} /> : <PanelLeftOpen size={16} strokeWidth={1.75} />}
              {open && <span>Collapse</span>}
            </button>
            <button
              onClick={logout}
              className="flex items-center rounded-md w-full transition-colors hover:text-accent-red"
              style={{
                gap: 12,
                padding: open ? "8px 10px" : "8px",
                justifyContent: open ? "flex-start" : "center",
                color: "var(--text-dim)",
                fontSize: 13,
              }}
              title="Sign out"
            >
              <LogOut size={16} strokeWidth={1.75} />
              {open && <span>Sign out</span>}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
