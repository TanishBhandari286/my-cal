import { type ClassValue, clsx } from "clsx";
import { format, parseISO } from "date-fns";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import { twMerge } from "tailwind-merge";

const IST = "Asia/Kolkata";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIST(isoString: string, fmt: string = "EEE, dd MMM yyyy 'at' hh:mm a"): string {
  const date = parseISO(isoString);
  const ist = toZonedTime(date, IST);
  return format(ist, fmt);
}

export function toISTISOString(date: Date): string {
  return fromZonedTime(date, IST).toISOString();
}

export function formatTimeRange(startISO: string, endISO: string): string {
  const start = parseISO(startISO);
  const end = parseISO(endISO);
  const startIST = toZonedTime(start, IST);
  const endIST = toZonedTime(end, IST);

  const isSameDay = format(startIST, "yyyy-MM-dd") === format(endIST, "yyyy-MM-dd");

  if (isSameDay) {
    return `${format(startIST, "EEE, dd MMM")} · ${format(startIST, "hh:mm a")} - ${format(endIST, "hh:mm a")}`;
  }
  return `${format(startIST, "EEE, dd MMM hh:mm a")} - ${format(endIST, "EEE, dd MMM hh:mm a")}`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

/** Deterministic avatar background color from a name — same person, same color, everywhere. */
export function avatarColor(name: string): string {
  const hue = (name.charCodeAt(0) * 37 + (name.charCodeAt(1) || 0) * 7) % 360;
  return `hsl(${hue}, 55%, 35%)`;
}
