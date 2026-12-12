"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { format, addHours, parseISO } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-bricolage", display: "swap" });
import Sidebar from "../components/layout/Sidebar";
import { SidebarProvider, useSidebar } from "../components/layout/SidebarContext";
import { Toaster } from "../components/Toaster";
import ChatWidget from "../components/chat/ChatWidget";
import { getEvents } from "../lib/api";

const IST = "Asia/Kolkata";

function NotificationChecker() {
  const pathname = usePathname();
  const notifiedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // Never run on the login/auth page — would trigger 401 → redirect loop
    if (pathname === "/login" || pathname === "/") return;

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
  const { open } = useSidebar();
  const isLoginPage = pathname === "/login" || pathname === "/";
  const isAuthPage = isLoginPage;
  // Focus is a full-bleed page; its own » button opens the sidebar as an overlay.
  const isFocus = pathname.startsWith("/focus");

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (isFocus) {
    return (
      <>
        {children}
        <ChatWidget />
      </>
    );
  }

  return (
    <>
      <Sidebar />
      <main
        style={{
          marginLeft: open ? "var(--sidebar-expanded)" : "var(--sidebar-collapsed)",
          transition: "margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
          height: "100vh",
          padding: "8px 8px 8px 0",
        }}
      >
        {/* Floating, rounded app frame over the sidebar background (like Sunsama) */}
        <div
          className="h-full overflow-hidden"
          style={{
            background: "var(--bg-base)",
            borderRadius: 8,
            boxShadow: "0 3px 5px rgba(0,0,0,0.99), 0 0 0 1px rgba(255,255,255,0.03)",
          }}
        >
          {children}
        </div>
      </main>
      <ChatWidget />
    </>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>{"Tanish's Planner"}</title>
        <meta name="description" content="Personal calendar with AI assistant" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className={bricolage.variable}>
        <SidebarProvider>
          <AppShell>{children}</AppShell>
          <Toaster />
          <NotificationChecker />
        </SidebarProvider>
      </body>
    </html>
  );
}
