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
    const endMin = Math.max(timeToMinutes(end), startMin + 30); // min 30 min height
    const top = (startMin / 60) * pxPerHour;
    const height = Math.max(((endMin - startMin) / 60) * pxPerHour, 28);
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
