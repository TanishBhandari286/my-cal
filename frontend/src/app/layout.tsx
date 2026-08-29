"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { format, addHours, parseISO } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { Menu } from "lucide-react";
import "./globals.css";
import Sidebar from "../components/layout/Sidebar";
import { SidebarProvider, useSidebar } from "../components/layout/SidebarContext";
import { Toaster } from "../components/Toaster";
import { getEvents } from "../lib/api";
import { CalendarMark } from "../lib/logo";

const IST = "Asia/Kolkata";

const AUTH_ROUTES = ["/login", "/"];
function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((p) => (p === "/" ? pathname === "/" : pathname.startsWith(p)));
}

function NotificationChecker() {
  const pathname = usePathname();
  const notifiedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // Never run on an auth page — would trigger 401 → redirect loop
    if (isAuthRoute(pathname)) return;

    if (typeof window === "undefined") return;
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    const stored = sessionStorage.getItem("notified_event_ids");
    if (stored) {
      try {
        notifiedRef.current = new Set(JSON.parse(stored));
      } catch {}
    }

    const check = async () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;

      const now = new Date();
      const from = now.toISOString();
      const to = addHours(now, 24).toISOString();

      try {
        const events = await getEvents(from, to);
        for (const ev of events) {
          if (notifiedRef.current.has(ev.id)) continue;

          const start = parseISO(ev.start_time);
          const diffMs = start.getTime() - now.getTime();
          const diffMin = diffMs / 60000;

          if (diffMin > 0 && diffMin <= 15) {
            const startIST = toZonedTime(start, IST);
            const timeStr = format(startIST, "hh:mm a");
            const detail = ev.location || ev.meet_link || "";
            const body = `Starts at ${timeStr}${detail ? ` — ${detail}` : ""}`;

            const notification = new Notification(ev.title, {
              body,
              icon: "/favicon.ico",
            });

            if (ev.meet_link) {
              notification.onclick = () => {
                window.open(ev.meet_link, "_blank");
              };
            }

            notifiedRef.current.add(ev.id);
            sessionStorage.setItem("notified_event_ids", JSON.stringify([...notifiedRef.current]));
          }
        }
      } catch {}
    };

    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, [pathname]);

  return null;
}

function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { open, toggle } = useSidebar();

  if (isAuthRoute(pathname)) {
    return <>{children}</>;
  }

  return (
    <>
      <Sidebar />

      <main
        className="app-main"
        style={{
          marginLeft: open ? "var(--sidebar-expanded)" : "var(--sidebar-collapsed)",
          transition: "margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
          height: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Mobile-only top bar — the sidebar is an off-canvas drawer below the
            lg breakpoint, so this is the only way to open it there. Part of
            normal flow (not fixed) so the page body below gets h-full, real
            height to fill, instead of every child re-claiming 100vh. */}
        <div
          className="lg:hidden flex items-center gap-3 px-4 flex-shrink-0"
          style={{ height: "56px", background: "var(--bg-surface)", borderBottom: "1px solid var(--border-subtle)" }}
        >
          <button
            onClick={toggle}
            aria-label="Open menu"
            className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ color: "var(--text-secondary)" }}
          >
            <Menu size={20} />
          </button>
          <CalendarMark size={24} />
          <span className="font-display text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            Calendar
          </span>
        </div>

        <div className="flex-1 min-h-0">
          {children}
        </div>
      </main>
    </>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>{"Calendar"}</title>
        <meta name="description" content="Personal calendar with AI assistant" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <SidebarProvider>
          <AppShell>{children}</AppShell>
          <Toaster />
          <NotificationChecker />
        </SidebarProvider>
      </body>
    </html>
  );
}
