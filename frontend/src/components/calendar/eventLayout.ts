import type { Event } from "../../types";

export const HOUR_HEIGHT = 64; // px per hour

export interface EventBlock {
  event: Event;
  column: number;
  totalColumns: number;
  top: number;    // px
  height: number; // px
}

function timeToMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Lay out a single day's events into overlap-aware columns for a time-grid view.
 *
 * pxPerHour defaults to HOUR_HEIGHT (the vertical day-column views: DayPanel, and
 * the original WeekView orientation). WeekView's flipped (hours-horizontal)
 * layout passes its own HOUR_WIDTH here instead — the two must always match
 * whatever scale that caller's grid/header actually renders at, or events and
 * gridlines silently drift onto different scales.
 */
export function layoutEvents(events: Event[], pxPerHour: number = HOUR_HEIGHT): EventBlock[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );

  const blocks: EventBlock[] = sorted.map((ev) => {
    const start = new Date(ev.start_time);
    const end = new Date(ev.end_time);
    const startMin = timeToMinutes(start);
    // Real elapsed duration from the timestamps themselves, not from independently
    // re-deriving each side's local time-of-day: for an event whose local end time
    // lands on the next calendar day (e.g. 11:00 PM-12:00 AM in the viewer's zone),
    // timeToMinutes(end) alone would read as *earlier* than timeToMinutes(start) —
    // that used to trip the "min 30 min" floor below and collapse any midnight-
    // crossing event to 30 minutes wide regardless of its actual length.
    const durationMin = Math.max((end.getTime() - start.getTime()) / 60_000, 30); // min 30 min for legibility
    const top = (startMin / 60) * pxPerHour;
    const height = Math.max((durationMin / 60) * pxPerHour, 28);
    return { event: ev, column: 0, totalColumns: 1, top, height };
  });

  const cols: number[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const startPx = b.top;
    const endPx = b.top + b.height;
    let col = 0;
    while (cols[col] !== undefined && cols[col] > startPx) col++;
    b.column = col;
    cols[col] = endPx;
  }

  for (const b of blocks) {
    const overlapping = blocks.filter(
      (other) => other.top < b.top + b.height && other.top + other.height > b.top
    );
    b.totalColumns = Math.max(...overlapping.map((o) => o.column)) + 1;
  }

  return blocks;
}
