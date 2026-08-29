"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Calendar, dateFnsLocalizer } from "react-big-calendar";
import withDragAndDrop from "react-big-calendar/lib/addons/dragAndDrop";
import { format, parse, startOfWeek, getDay, addDays, subDays } from "date-fns";
import { Plus, ChevronLeft, ChevronRight, CalendarDays, Grid3x3 } from "lucide-react";

import {
  getEvents,
  rescheduleEvent as apiRescheduleEvent,
  deleteEvent as apiDeleteEvent,
} from "../../lib/api";
import { useToast } from "../Toaster";
import TopBar from "../layout/TopBar";
import EventModal from "./EventModal";
import EventDetailPopover from "./EventDetailPopover";
import DayPanel from "./DayPanel";
import WeekView from "./WeekView";
import UpcomingEventsPanel from "./UpcomingEventsPanel";
import type { Event } from "../../types";

import "react-big-calendar/lib/addons/dragAndDrop/styles.css";

const DnDCalendar = withDragAndDrop(Calendar);

const locales = { "en-US": require("date-fns/locale/en-US") };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

function formatHeaderDate(date: Date): string {
  return format(date, "MMMM yyyy");
}

export default function CalendarView() {
  const [events, setEvents] = useState<Event[]>([]);
  const [date, setDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<Event | undefined>();
  const [defaultSlot, setDefaultSlot] = useState<{ start: Date; end: Date } | undefined>();
  const [popoverEvent, setPopoverEvent] = useState<Event | null>(null);
  const [popoverPos, setPopoverPos] = useState({ x: 0, y: 0 });
  const { toast } = useToast();
  const prevRangeRef = useRef<string>("");

  const getVisibleRange = useCallback(() => {
    if (viewMode === "week") {
      const weekStart = startOfWeek(date, { weekStartsOn: 1 });
      return {
        from: subDays(weekStart, 1).toISOString(),
        to:   addDays(weekStart, 8).toISOString(),
      };
    }
    const firstDay = startOfWeek(
      new Date(date.getFullYear(), date.getMonth(), 1),
      { weekStartsOn: 1 }
    );
    return {
      from: subDays(firstDay, 7).toISOString(),
      to:   addDays(firstDay, 42).toISOString(),
    };
  }, [date, viewMode]);

  const fetchEvents = useCallback(async () => {
    try {
      const range = getVisibleRange();
      const data = await getEvents(range.from, range.to);
      setEvents(data);
    } catch {
      toast("Failed to load events", "error");
    }
  }, [toast, getVisibleRange]);

  useEffect(() => {
    const rangeKey = JSON.stringify(getVisibleRange());
    if (rangeKey !== prevRangeRef.current) {
      prevRangeRef.current = rangeKey;
      fetchEvents();
    }
  }, [fetchEvents, getVisibleRange]);

  const calendarEvents = events.map((e) => ({
    id: e.id,
    title: e.title,
    start: new Date(e.start_time),
    end:   new Date(e.end_time),
    resource: e,
  }));

  const eventStyleGetter = (event: { resource?: Event }) => {
    const color = event.resource?.color || "#818cf8";
    return {
      style: {
        backgroundColor: color,
        border: "none",
        borderRadius: "6px",
        color: "white",
        fontSize: "13px",
        fontWeight: "500",
        padding: "2px 7px",
        boxShadow: `0 2px 8px ${color}44`,
        cursor: "pointer",
      },
    };
  };

  const eventComponent = ({ event }: any) => {
    const startTime = format(event.start, "h:mm a");
    return (
      <div className="flex items-center gap-1 h-full">
        <span className="text-xs opacity-75 flex-shrink-0 hidden sm:inline">{startTime}</span>
        <span className="truncate flex-1 leading-tight">{event.title}</span>
      </div>
    );
  };

  const handleEventDrop = async ({ event, start, end }: any) => {
    const newStart = start.toISOString();
    const newEnd   = end.toISOString();
    const optimisticEvents = events.map((e) =>
      e.id === event.id ? { ...e, start_time: newStart, end_time: newEnd } : e
    );
    setEvents(optimisticEvents);
    try {
      await apiRescheduleEvent(event.id, { start_time: newStart, end_time: newEnd });
      toast("Event rescheduled", "success");
    } catch {
      setEvents(events);
      toast("Failed to reschedule event", "error");
    }
  };

  // Clicking an event on the month grid → show detail popover
  const handleSelectEvent = ({ resource, nativeEvent }: any) => {
    setPopoverEvent(resource);
    setPopoverPos({ x: nativeEvent.clientX, y: nativeEvent.clientY });
  };

  // Clicking an empty date slot → open the Day Panel for that date
  const handleSelectSlot = ({ start }: { start: Date; end: Date }) => {
    setSelectedDay(start);
  };

  // Clicking a time slot inside the DayPanel → open EventModal
  const handleDayPanelSlotClick = (start: Date, end: Date) => {
    setEditEvent(undefined);
    setDefaultSlot({ start, end });
    setModalOpen(true);
  };

  // Clicking an event inside the DayPanel → show popover
  const handleDayPanelEventClick = (event: Event, e: React.MouseEvent) => {
    setPopoverEvent(event);
    setPopoverPos({ x: e.clientX, y: e.clientY });
  };

  const handleEdit = (event: Event) => {
    setPopoverEvent(null);
    setEditEvent(event);
    setDefaultSlot(undefined);
    setModalOpen(true);
  };

  const handleDelete = async (event: Event) => {
    if (!confirm("Delete this event?")) return;
    try {
      await apiDeleteEvent(event.id);
      toast("Event deleted", "success");
      setPopoverEvent(null);
      fetchEvents();
    } catch {
      toast("Failed to delete event", "error");
    }
  };

  const navigate = (direction: "prev" | "next" | "today") => {
    if (direction === "today") { setDate(new Date()); return; }
    if (viewMode === "week") {
      setDate(addDays(date, direction === "next" ? 7 : -7));
      return;
    }
    const next = new Date(date);
    next.setMonth(next.getMonth() + (direction === "next" ? 1 : -1));
    setDate(next);
  };

  const isCurrentMonth =
    date.getMonth() === new Date().getMonth() &&
    date.getFullYear() === new Date().getFullYear();

  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const weekEnd = addDays(weekStart, 6);
  const isCurrentWeek =
    startOfWeek(new Date(), { weekStartsOn: 1 }).getTime() === weekStart.getTime();
  const isCurrentPeriod = viewMode === "week" ? isCurrentWeek : isCurrentMonth;
  const headerLabel =
    viewMode === "week"
      ? weekStart.getMonth() === weekEnd.getMonth()
        ? `${format(weekStart, "MMM d")} – ${format(weekEnd, "d, yyyy")}`
        : `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`
      : formatHeaderDate(date);

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ background: "var(--bg-base)" }}
    >
      {/* ── Top Bar ── */}
      <TopBar
        onSelectEvent={(event) => {
          setDate(new Date(event.start_time));
          setPopoverEvent(event);
          setPopoverPos({ x: window.innerWidth / 2, y: 160 });
        }}
      >
        {/* Left: Nav controls */}
        <div className="flex items-center gap-2 flex-wrap gap-y-2">
          <div className="flex items-center gap-1">
            <button
              onClick={() => navigate("prev")}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; (e.currentTarget as HTMLElement).style.color = "var(--text-primary)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; }}
              aria-label={viewMode === "week" ? "Previous week" : "Previous month"}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => navigate("next")}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
              style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; (e.currentTarget as HTMLElement).style.color = "var(--text-primary)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"; }}
              aria-label={viewMode === "week" ? "Next week" : "Next month"}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={() => navigate("today")}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all"
            style={{
              background: isCurrentPeriod ? "var(--accent-primary)" : "var(--bg-elevated)",
              color: isCurrentPeriod ? "white" : "var(--text-secondary)",
              border: "1px solid var(--border)",
            }}
          >
            Today
          </button>

          <h2
            className="text-base font-semibold ml-1"
            style={{ color: "var(--text-primary)", fontFamily: "'Outfit', sans-serif" }}
          >
            {headerLabel}
          </h2>

          {/* Week / Month toggle */}
          <div
            className="flex items-center gap-0.5 ml-2 p-0.5 rounded-lg"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
          >
            <button
              onClick={() => setViewMode("week")}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all"
              style={{
                background: viewMode === "week" ? "var(--accent-primary)" : "transparent",
                color: viewMode === "week" ? "white" : "var(--text-muted)",
              }}
            >
              <CalendarDays size={13} />
              Week
            </button>
            <button
              onClick={() => setViewMode("month")}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all"
              style={{
                background: viewMode === "month" ? "var(--accent-primary)" : "transparent",
                color: viewMode === "month" ? "white" : "var(--text-muted)",
              }}
            >
              <Grid3x3 size={13} />
              Month
            </button>
          </div>
        </div>

        {/* Right: New Event button — full-width CTA on its own row on mobile
            (deliberate, not an accidental flex-wrap orphan), flush right
            next to the search box on desktop like before. */}
        <button
          onClick={() => {
            setEditEvent(undefined);
            setDefaultSlot(undefined);
            setModalOpen(true);
          }}
          className="btn-primary flex items-center justify-center gap-2 px-4 py-2 text-sm w-full sm:w-auto sm:ml-auto"
        >
          <Plus size={15} />
          New Event
        </button>
      </TopBar>

      {/* ── Main layout ── */}
      {viewMode === "week" ? (
        <div className="flex flex-1 overflow-hidden">
          {/* 7-day time-grid */}
          <div className="overflow-hidden px-4 pb-4 pt-2" style={{ flex: 1, minWidth: 0 }}>
            <WeekView
              date={date}
              events={events}
              onSlotClick={handleDayPanelSlotClick}
              onEventClick={handleDayPanelEventClick}
            />
          </div>

          {/* Upcoming events, with tick / cross completion — desktop/tablet only,
              the week grid needs the full width to stay usable on mobile */}
          <div className="hidden md:flex">
            <UpcomingEventsPanel />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          {/* Month Calendar */}
          <div
            className="overflow-hidden px-4 pb-4 pt-2 transition-all duration-300"
            style={{ flex: 1, minWidth: 0 }}
          >
            <DnDCalendar
              localizer={localizer}
              events={calendarEvents}
              startAccessor={(e: any) => e.start}
              endAccessor={(e: any) => e.end}
              view="month"
              views={["month"]}
              date={date}
              onView={() => {}}
              onNavigate={setDate}
              onSelectEvent={handleSelectEvent}
              onSelectSlot={handleSelectSlot}
              selectable
              eventPropGetter={eventStyleGetter}
              onEventDrop={handleEventDrop}
              resizable={false}
              components={{
                toolbar: () => null,
                event: eventComponent,
              }}
              style={{ height: "100%" }}
              popup
            />
          </div>

          {/* Day Panel (slides in when a day is selected) */}
          {selectedDay && (
            <DayPanel
              date={selectedDay}
              events={events}
              onClose={() => setSelectedDay(null)}
              onSlotClick={handleDayPanelSlotClick}
              onEventClick={handleDayPanelEventClick}
            />
          )}
        </div>
      )}

      {/* ── Event Modal ── */}
      {modalOpen && (
        <EventModal
          event={editEvent}
          defaultStart={defaultSlot?.start}
          defaultEnd={defaultSlot?.end}
          onClose={() => {
            setModalOpen(false);
            setDefaultSlot(undefined);
          }}
          onSaved={() => {
            setModalOpen(false);
            setDefaultSlot(undefined);
            fetchEvents();
          }}
        />
      )}

      {/* ── Event Detail Popover ── */}
      {popoverEvent && (
        <EventDetailPopover
          event={popoverEvent}
          position={popoverPos}
          onClose={() => setPopoverEvent(null)}
          onEdit={() => handleEdit(popoverEvent)}
          onDelete={() => handleDelete(popoverEvent)}
        />
      )}
    </div>
  );
}
