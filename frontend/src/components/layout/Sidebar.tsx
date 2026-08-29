"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar, Contact, Sparkles, LogOut,
  ChevronLeft, Menu, BarChart3, Settings,
} from "lucide-react";
import { useSidebar } from "./SidebarContext";
import { logout, getMe } from "../../lib/auth";
import { CalendarMark } from "../../lib/logo";

// One accent (indigo, the same signature as the emails/landing page) for every
// item — was a distinct color per section, traded for brand cohesion; icon
// shape still differentiates sections at a glance.
const NAV_COLOR = "#818cf8";
const navItems = [
  { href: "/calendar",         label: "Calendar",     icon: Calendar },
  { href: "/contacts",         label: "Contacts",     icon: Contact },
  { href: "/ai",               label: "AI Assistant", icon: Sparkles },
  { href: "/insights",         label: "Insights",     icon: BarChart3 },
  { href: "/settings/api-key", label: "Settings",     icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { open, toggle, close } = useSidebar();
  const [email, setEmail] = useState<string | null>(null);
  const [picture, setPicture] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    getMe().then((me) => {
      setEmail(me?.email ?? null);
      setPicture(me?.picture ?? null);
      setFirstName(me?.name?.split(" ")[0] ?? null);
    });
  }, []);

  // On mobile the drawer covers the whole page, so close it once navigation
  // actually lands on the new route — desktop's `open` instead means "rail
  // expanded", a preference that should persist across pages, so this only
  // fires under the drawer breakpoint.
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (typeof window !== "undefined" && window.innerWidth < 1024) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const initials = email ? email.slice(0, 2).toUpperCase() : "··";

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          style={{ background: "rgba(0,0,0,0.5)" }}
          onClick={toggle}
        />
      )}

      <aside
        className={`app-sidebar fixed left-0 top-0 h-screen z-40 flex flex-col overflow-hidden ${open ? "is-open" : ""}`}
        style={{
          width: open ? "var(--sidebar-expanded)" : "var(--sidebar-collapsed)",
          background: "var(--bg-surface)",
          borderRight: "1px solid var(--border-subtle)",
          transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {/* ── Logo / Header ── */}
        <div
          className="flex items-center h-16 px-4 flex-shrink-0 relative"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          {/* Logo icon — always visible */}
          <div className="flex-shrink-0">
            <CalendarMark size={32} />
          </div>

          {/* App name — only when open */}
          <div
            className="ml-3 overflow-hidden"
            style={{
              opacity: open ? 1 : 0,
              width: open ? "auto" : 0,
              transition: "opacity 0.2s ease, width 0.25s ease",
              whiteSpace: "nowrap",
            }}
          >
            <span
              className="font-display text-base font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              {firstName ? `${firstName}’s` : "My"}
            </span>
            <span
              className="font-display text-base font-bold gradient-text ml-1"
            >
              Calendar
            </span>
          </div>

          {/* Toggle button — only when open */}
          {open && (
            <button
              onClick={toggle}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center transition-colors"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; (e.currentTarget as HTMLElement).style.color = "var(--text-primary)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; }}
            >
              <ChevronLeft size={14} />
            </button>
          )}
        </div>

        {/* ── Open toggle when collapsed ── */}
        {!open && (
          <button
            onClick={toggle}
            className="mx-auto mt-3 w-8 h-8 rounded-lg flex items-center justify-center transition-colors flex-shrink-0"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; (e.currentTarget as HTMLElement).style.color = "var(--text-primary)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; }}
          >
            <Menu size={16} />
          </button>
        )}

        {/* ── Nav Items ── */}
        <nav className="flex-1 py-4 space-y-1 px-2 overflow-hidden">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname.startsWith(href);
            const color = NAV_COLOR;
            return (
              <div
                key={href}
                className="tooltip"
                data-tip={!open ? label : undefined}
              >
                <Link
                  href={href}
                  className="flex items-center rounded-xl transition-all duration-150 group"
                  style={{
                    gap: open ? "12px" : "0",
                    padding: open ? "10px 12px" : "10px",
                    justifyContent: open ? "flex-start" : "center",
                    background: isActive ? `${color}18` : "transparent",
                    color: isActive ? color : "var(--text-muted)",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                      (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.color = "var(--text-muted)";
                    }
                  }}
                >
                  {/* Active indicator */}
                  {isActive && (
                    <div
                      className="absolute left-0 w-0.5 h-6 rounded-r-full"
                      style={{ background: color }}
                    />
                  )}

                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
                    style={{
                      background: isActive ? `${color}22` : "transparent",
                      color: isActive ? color : "inherit",
                    }}
                  >
                    <Icon size={17} />
                  </div>

                  <span
                    className="text-sm font-medium overflow-hidden"
                    style={{
                      opacity: open ? 1 : 0,
                      width: open ? "auto" : 0,
                      transition: "opacity 0.15s ease, width 0.25s ease",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {label}
                  </span>
                </Link>
              </div>
            );
          })}
        </nav>

        {/* ── Bottom section ── */}
        <div
          className="px-2 py-3 space-y-1 flex-shrink-0"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >

          {/* Sign out */}
          <div className="tooltip" data-tip={!open ? "Sign out" : undefined}>
            <button
              onClick={logout}
              className="flex items-center rounded-xl w-full transition-colors"
              style={{
                gap: open ? "12px" : "0",
                padding: open ? "8px 12px" : "8px",
                justifyContent: open ? "flex-start" : "center",
                color: "var(--text-muted)",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(244,63,94,0.08)"; (e.currentTarget as HTMLElement).style.color = "var(--accent-red)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; }}
            >
              <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
                <LogOut size={15} />
              </div>
              <span
                className="text-xs overflow-hidden"
                style={{
                  opacity: open ? 1 : 0,
                  width: open ? "auto" : 0,
                  transition: "opacity 0.15s ease",
                  whiteSpace: "nowrap",
                }}
              >
                Sign out
              </span>
            </button>
          </div>

          {/* Avatar */}
          <div
            className="flex items-center mt-2"
            style={{
              gap: open ? "10px" : "0",
              padding: open ? "6px 12px" : "6px",
              justifyContent: open ? "flex-start" : "center",
            }}
          >
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={picture}
                alt=""
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full flex-shrink-0 object-cover"
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                style={{ background: "var(--gradient-primary)" }}
              >
                {initials}
              </div>
            )}
            <div
              className="overflow-hidden"
              style={{
                opacity: open ? 1 : 0,
                width: open ? "auto" : 0,
                transition: "opacity 0.15s ease",
                whiteSpace: "nowrap",
              }}
            >
              <p className="text-xs font-medium truncate max-w-[140px]" style={{ color: "var(--text-secondary)" }}>{email || "…"}</p>
              <p className="text-xs" style={{ color: "var(--text-dim)" }}>Personal</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
