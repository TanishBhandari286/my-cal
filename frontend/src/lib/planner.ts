import { addDays, format, parseISO } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import type { Task } from "../types";

export const IST = "Asia/Kolkata";
export const HOUR_PX = 48;
export const FIRST_HOUR = 6;
export const LAST_HOUR = 23;
export const DEFAULT_ESTIMATE = 30;
export const WORK_START_MIN = 9 * 60;
export const DURATION_PRESETS = [15, 30, 45, 60, 90, 120, 180];

// ── dates (all in IST, as YYYY-MM-DD strings) ────────────────────────────────

export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());

export function nowMinutesIST(): number {
  const n = toZonedTime(new Date(), IST);
  return n.getHours() * 60 + n.getMinutes();
}

export function minutesOfDayIST(iso: string): number {
  const d = toZonedTime(parseISO(iso), IST);
  return d.getHours() * 60 + d.getMinutes();
}

export function dateOfIST(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(parseISO(iso));
}

export const addDaysStr = (date: string, n: number) => format(addDays(parseISO(date), n), "yyyy-MM-dd");

/** Monday of the week containing `date`. */
export function weekStartOf(date: string): string {
  const d = parseISO(date);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  return addDaysStr(date, -dow);
}

export const weekDays = (weekStart: string) => Array.from({ length: 7 }, (_, i) => addDaysStr(weekStart, i));

// ── formatting ───────────────────────────────────────────────────────────────

export function fmtDuration(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

/** 90 → "1h 30m" (used for stats). */
export function fmtHuman(min: number): string {
  if (min <= 0) return "0m";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

export function fmtClock(min: number): string {
  return `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

// ── quick add: "Study DSA #work 1h30" ────────────────────────────────────────

function parseDuration(tok: string): number | null {
  let m = tok.match(/^(\d+(?:\.\d+)?)h(?:(\d+)m?)?$/i);
  if (m) return Math.round(parseFloat(m[1]) * 60) + (m[2] ? parseInt(m[2], 10) : 0);
  m = tok.match(/^(\d+)m(?:in)?$/i);
  if (m) return parseInt(m[1], 10);
  return null;
}

export function parseQuickAdd(input: string): { title: string; tag: string | null; estimate: number | null } {
  let text = ` ${input} `;
  let tag: string | null = null;
  let estimate: number | null = null;

  const tagM = text.match(/\s#([\w-]+)(?=\s)/);
  if (tagM) {
    tag = tagM[1];
    text = text.replace(tagM[0], " ");
  }
  const durM = text.match(/\s((?:\d+(?:\.\d+)?h(?:\d+m?)?)|(?:\d+m(?:in)?))(?=\s)/i);
  if (durM) {
    const d = parseDuration(durM[1]);
    if (d && d > 0) {
      estimate = d;
      text = text.replace(durM[0], " ");
    }
  }
  return { title: text.replace(/\s+/g, " ").trim(), tag, estimate };
}

// ── scheduling ───────────────────────────────────────────────────────────────

export interface Block {
  id: string;
  title: string;
  start: number; // minutes from midnight
  end: number;
  color?: string;
  kind: "event" | "task";
}

/** Lay open tasks out one after another from "now" (today) or 9:00, skipping over events. */
export function scheduleTasks(tasks: Task[], events: Block[], date: string): Map<string, number> {
  const today = todayIST();
  let cursor = WORK_START_MIN;
  if (date === today) cursor = Math.max(Math.ceil(nowMinutesIST() / 5) * 5, WORK_START_MIN);

  const starts = new Map<string, number>();
  const sorted = [...events].sort((a, b) => a.start - b.start);
  for (const t of tasks) {
    const dur = t.estimate_minutes ?? DEFAULT_ESTIMATE;
    let moved = true;
    while (moved) {
      moved = false;
      for (const ev of sorted) {
        if (cursor < ev.end && cursor + dur > ev.start) {
          cursor = ev.end;
          moved = true;
        }
      }
    }
    starts.set(t.id, cursor);
    cursor += dur;
  }
  return starts;
}

// ── work-hour boundary marker (dotted zigzag, like the planner timelines) ─────

export const WORK_HOURS = { start: 9, end: 17 };

export const ZIGZAG_BG =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='6'><polyline points='0,5 3,1 6,5 9,1 12,5' fill='none' stroke='%23666' stroke-width='1'/></svg>\")";

export function fmtClock12(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function fmtMinSec(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
