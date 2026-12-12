import { toZonedTime } from "date-fns-tz";

export function toISTISOString(date: Date): string {
  return toZonedTime(date, "Asia/Kolkata").toISOString();
}
