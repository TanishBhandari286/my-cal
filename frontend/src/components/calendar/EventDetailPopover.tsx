"use client";

import { useState, useEffect, useRef } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { formatTimeRange } from "../../lib/utils";
import type { Event } from "../../types";

interface Props {
  event: Event;
  position: { x: number; y: number };
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function EventDetailPopover({ event, position, onClose, onEdit, onDelete }: Props) {
  const [adjustedPos, setAdjustedPos] = useState({ top: 0, left: 0 });
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const popupWidth = 320;
    const popupHeight = 250;
    let left = position.x;
    let top = position.y;

    if (left + popupWidth > window.innerWidth) {
      left = window.innerWidth - popupWidth - 10;
    }
    if (top + popupHeight > window.innerHeight) {
      top = window.innerHeight - popupHeight - 10;
    }
    if (left < 10) left = 10;
    if (top < 10) top = 10;

    setAdjustedPos({ left, top });

    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [position, onClose]);

  return (
    <div
      ref={popoverRef}
      className="fixed z-50 w-80 bg-bg-surface border border-border rounded-xl p-4 shadow-2xl animate-fade-in"
      style={{ top: adjustedPos.top, left: adjustedPos.left }}
    >
      <div className="flex items-start gap-3 mb-3">
        <div
          className="w-1.5 h-full min-h-[2.5rem] rounded-full flex-shrink-0"
          style={{ backgroundColor: event.color }}
        />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-text-primary truncate">{event.title}</h3>
          <p className="text-xs text-text-yellow mt-0.5">
            {formatTimeRange(event.start_time, event.end_time)}
          </p>
        </div>
      </div>

      {event.meet_link && (
        <a
          href={event.meet_link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent-green/10 border border-accent-green/30 text-accent-green rounded-md text-xs font-medium hover:bg-accent-green/20 transition-colors mb-3"
        >
          <ExternalLink size={12} />
          Join Meeting
        </a>
      )}

      {event.contacts.length > 0 && (
        <div className="mb-3">
          <p className="text-xs text-text-muted mb-1.5">Attendees</p>
          <div className="flex flex-wrap gap-1">
            {event.contacts.map((c) => (
              <span
                key={c.id}
                className="px-2 py-0.5 rounded-full bg-bg-elevated text-xs text-accent-purple"
              >
                {c.name}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 pt-3 border-t border-border">
        <button
          onClick={onEdit}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-text-secondary hover:text-accent-blue hover:bg-accent-blue/10 rounded-md transition-colors"
        >
          <Pencil size={14} />
          Edit
        </button>
        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-text-muted hover:text-accent-red hover:bg-accent-red/10 rounded-md transition-colors"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </div>
  );
}
