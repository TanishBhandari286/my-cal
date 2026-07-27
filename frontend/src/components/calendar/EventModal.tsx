"use client";

import { useState, useEffect } from "react";
import { X, Trash2, Search, Repeat, MapPin, Link, Clock, Users, Palette, ChevronDown } from "lucide-react";

import {
  createEvent, updateEvent, rescheduleEvent, deleteEvent,
  getContacts, type ParsedEventResult,
} from "../../lib/api";
import { toISTISOString } from "../../lib/utils";
import { useToast } from "../Toaster";
import { EVENT_COLORS, type Event, type Contact } from "../../types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildRRule(
  freq: string,
  bydays: number[],
  endDate: string | null,
  count: number | null
): string | undefined {
  if (freq === "none") return undefined;
  const parts = [`FREQ=${freq.toUpperCase()}`];
  if (bydays.length > 0)
    parts.push(`BYDAY=${bydays.map((d) => DAYS[d].slice(0, 2).toUpperCase()).join(",")}`);
  return parts.join(";");
}

function parseRRule(rule: string | undefined | null): { freq: string; bydays: number[] } {
  if (!rule) return { freq: "none", bydays: [] };
  const parts = rule.split(";");
  const freqPart = parts.find((p) => p.startsWith("FREQ="));
  const bydayPart = parts.find((p) => p.startsWith("BYDAY="));
  const freq = freqPart ? freqPart.split("=")[1].toLowerCase() : "none";
  const bydays = bydayPart
    ? bydayPart.split("=")[1].split(",")
        .map((d) => DAYS.findIndex((day) => day.slice(0, 2).toUpperCase() === d.toUpperCase()))
        .filter((d) => d >= 0)
    : [];
  return { freq, bydays };
}

interface Props {
  event?: Event;
  quickAdd?: ParsedEventResult;
  defaultStart?: Date;
  defaultEnd?: Date;
  onClose: () => void;
  onSaved: () => void;
}

function toLocalISO(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Tab = "details" | "repeat" | "contacts";

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--bg-base)",
  border: "1px solid var(--border)",
  borderRadius: "10px",
  color: "var(--text-primary)",
  fontSize: "14px",
  padding: "10px 14px",
  outline: "none",
  transition: "border-color 0.2s, box-shadow 0.2s",
  fontFamily: "inherit",
};

function Field({ label, icon: Icon, children }: {
  label: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
        style={{ color: "var(--text-muted)" }}>
        {Icon && <Icon size={11} />}
        {label}
      </label>
      {children}
    </div>
  );
}

export default function EventModal({
  event, quickAdd, defaultStart, defaultEnd, onClose, onSaved,
}: Props) {
  const isEdit = !!event;
  const { toast } = useToast();
  const parsed = parseRRule(event?.recurrence_rule);

  // Determine initial start/end
  const getInitialStart = () => {
    if (event) return toLocalISO(event.start_time);
    if (quickAdd?.parsed_event?.start_time) return toLocalISO(quickAdd.parsed_event.start_time);
    if (defaultStart) return toLocalISO(defaultStart);
    // Default to next round hour
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return toLocalISO(d);
  };
  const getInitialEnd = () => {
    if (event) return toLocalISO(event.end_time);
    if (quickAdd?.parsed_event?.end_time) return toLocalISO(quickAdd.parsed_event.end_time);
    if (defaultEnd) return toLocalISO(defaultEnd);
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 2);
    return toLocalISO(d);
  };

  const [tab, setTab] = useState<Tab>("details");
  const [title, setTitle] = useState(event?.title || quickAdd?.parsed_event?.title || "");
  const [description, setDescription] = useState(event?.description || quickAdd?.parsed_event?.description || "");
  const [startTime, setStartTime] = useState(getInitialStart());
  const [endTime, setEndTime] = useState(getInitialEnd());
  const [location, setLocation] = useState(event?.location || quickAdd?.parsed_event?.location || "");
  const [meetLink, setMeetLink] = useState(event?.meet_link || "");
  const [color, setColor] = useState(event?.color || "#6366f1");
  const [repeats, setRepeats] = useState(parsed.freq !== "none");
  const [repeatFreq, setRepeatFreq] = useState(parsed.freq !== "none" ? parsed.freq : "weekly");
  const [repeatDays, setRepeatDays] = useState<number[]>(parsed.bydays);
  const [repeatEndDate, setRepeatEndDate] = useState(event?.recurrence_end ? event.recurrence_end.slice(0, 10) : "");
  const [repeatCount, setRepeatCount] = useState<number | null>(null);
  const [repeatEndType, setRepeatEndType] = useState<"never" | "date" | "count">("never");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(
    quickAdd?.contact_ids || event?.contacts?.map((c) => c.id) || []
  );
  const [unresolvedNames] = useState<string[]>(quickAdd?.unresolved_names || []);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getContacts().then(setContacts).catch(() => {});
  }, []);

  useEffect(() => {
    if (event) {
      setStartTime(toLocalISO(event.start_time));
      setEndTime(toLocalISO(event.end_time));
    }
  }, [event]);

  // Auto-update end time when start changes (preserve duration)
  const handleStartChange = (value: string) => {
    setStartTime(value);
    if (value && startTime && endTime) {
      const oldStart = new Date(startTime).getTime();
      const oldEnd   = new Date(endTime).getTime();
      const duration = oldEnd - oldStart;
      const newStart = new Date(value).getTime();
      const newEnd   = new Date(newStart + duration);
      setEndTime(toLocalISO(newEnd));
    }
  };

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleContact = (id: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleRepeatDay = (idx: number) => {
    setRepeatDays((prev) => prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]);
  };

  const selectedContacts = contacts.filter((c) => selectedContactIds.includes(c.id));

  const handleSave = async () => {
    if (!title || !startTime || !endTime) return;
    setSaving(true);
    try {
      const startISO = toISTISOString(new Date(startTime));
      const endISO   = toISTISOString(new Date(endTime));

      let recurrenceRule: string | undefined;
      let recurrenceEnd: string | undefined;
      if (repeats) {
        recurrenceRule = buildRRule(
          repeatFreq, repeatDays,
          repeatEndType === "date" ? repeatEndDate : null,
          repeatEndType === "count" ? repeatCount : null
        );
        if (repeatEndType === "date" && repeatEndDate) {
          recurrenceEnd = new Date(repeatEndDate + "T23:59:59").toISOString();
        }
      }

      const eventData = {
        title,
        description: description || undefined,
        start_time: startISO,
        end_time: endISO,
        location: location || undefined,
        meet_link: meetLink || undefined,
        color,
        recurrence_rule: recurrenceRule,
        recurrence_end: recurrenceEnd,
      };

      if (isEdit) {
        const timeChanged =
          new Date(event!.start_time).getTime() !== new Date(startISO).getTime() ||
          new Date(event!.end_time).getTime()   !== new Date(endISO).getTime();

        if (timeChanged && !description && title === event!.title && color === event!.color && !repeats) {
          await rescheduleEvent(event!.id, { start_time: startISO, end_time: endISO });
        } else {
          await updateEvent(event!.id, { ...eventData, contact_ids: selectedContactIds });
        }
        toast("Event updated", "success");
      } else {
        await createEvent({ ...eventData, contact_ids: selectedContactIds });
        const count = selectedContactIds.length;
        toast(
          count > 0
            ? `Event created · Invitations sent to ${count} contact${count > 1 ? "s" : ""}`
            : "Event created",
          "success"
        );
      }
      onSaved();
    } catch {
      toast("Failed to save event", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!event || !confirm("Delete this event?")) return;
    try {
      await deleteEvent(event.id);
      toast("Event deleted", "success");
      onSaved();
    } catch {
      toast("Failed to delete", "error");
    }
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "details",  label: "Details",  icon: Clock },
    { id: "repeat",   label: "Repeat",   icon: Repeat },
    { id: "contacts", label: "Contacts", icon: Users },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-xl animate-fade-in-scale flex flex-col overflow-hidden"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "20px",
          boxShadow: "var(--modal)",
          maxHeight: "90vh",
        }}
      >
        {/* ── Header ── */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-3 h-3 rounded-full flex-shrink-0"
              style={{ background: color }}
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title"
              className="text-lg font-semibold bg-transparent outline-none placeholder:text-text-dim"
              style={{ color: "var(--text-primary)", fontFamily: "'Outfit', sans-serif", minWidth: 0, flex: 1 }}
              autoFocus
            />
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors flex-shrink-0"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Productive hint ── */}
        {!title.toLowerCase().includes("#productive") && (
          <div
            className="mx-6 mt-3 px-3 py-1.5 rounded-lg text-xs"
            style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)", color: "#818cf8" }}
          >
            💡 Add <strong>#productive</strong> to the title to track it in your productivity score
          </div>
        )}
        {title.toLowerCase().includes("#productive") && (
          <div
            className="mx-6 mt-3 px-3 py-1.5 rounded-lg text-xs"
            style={{ background: "rgba(52,211,153,0.06)", border: "1px solid rgba(52,211,153,0.15)", color: "#34d399" }}
          >
            ✅ This event counts toward your productivity score
          </div>
        )}

        {/* ── Unresolved names warning ── */}
        {unresolvedNames.length > 0 && (
          <div
            className="mx-6 mt-4 px-4 py-3 rounded-xl text-sm animate-fade-in"
            style={{
              background: "rgba(251,191,36,0.08)",
              border: "1px solid rgba(251,191,36,0.25)",
              color: "var(--text-yellow)",
            }}
          >
            ⚠ Could not find: {unresolvedNames.join(", ")} — add them in Contacts first
          </div>
        )}

        {/* ── Tabs ── */}
        <div
          className="flex px-6 gap-1 pt-3 flex-shrink-0"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg transition-all relative"
              style={{
                color: tab === id ? "var(--accent-primary)" : "var(--text-muted)",
                background: tab === id ? "var(--bg-elevated)" : "transparent",
              }}
            >
              <Icon size={12} />
              {label}
              {id === "contacts" && selectedContactIds.length > 0 && (
                <span
                  className="ml-1 px-1.5 py-0.5 rounded-full text-xs"
                  style={{ background: "var(--accent-primary)", color: "white", fontSize: "10px" }}
                >
                  {selectedContactIds.length}
                </span>
              )}
              {tab === id && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full"
                  style={{ background: "var(--accent-primary)" }}
                />
              )}
            </button>
          ))}
        </div>

        {/* ── Tab content (scrollable) ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5">

          {/* ── DETAILS TAB ── */}
          {tab === "details" && (
            <div className="space-y-5">
              {/* Description */}
              <Field label="Description">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Add a description..."
                  style={{ ...inputStyle, resize: "none" }}
                  onFocus={(e) => {
                    (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                    (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                  }}
                  onBlur={(e) => {
                    (e.target as HTMLElement).style.borderColor = "var(--border)";
                    (e.target as HTMLElement).style.boxShadow = "none";
                  }}
                />
              </Field>

              {/* Date/Time grid */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Start" icon={Clock}>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => handleStartChange(e.target.value)}
                    style={inputStyle}
                    onFocus={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                      (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                    }}
                    onBlur={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--border)";
                      (e.target as HTMLElement).style.boxShadow = "none";
                    }}
                  />
                </Field>
                <Field label="End" icon={Clock}>
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    style={inputStyle}
                    onFocus={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                      (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                    }}
                    onBlur={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--border)";
                      (e.target as HTMLElement).style.boxShadow = "none";
                    }}
                  />
                </Field>
              </div>

              {/* Location */}
              <Field label="Location" icon={MapPin}>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: "var(--text-dim)", pointerEvents: "none" }} />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Room, address, or URL"
                    style={{ ...inputStyle, paddingLeft: "36px" }}
                    onFocus={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                      (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                    }}
                    onBlur={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--border)";
                      (e.target as HTMLElement).style.boxShadow = "none";
                    }}
                  />
                </div>
              </Field>

              {/* Meet Link */}
              <Field label="Meet Link" icon={Link}>
                <div className="relative">
                  <Link size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: "var(--text-dim)", pointerEvents: "none" }} />
                  <input
                    value={meetLink}
                    onChange={(e) => setMeetLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    style={{ ...inputStyle, paddingLeft: "36px" }}
                    onFocus={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                      (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                    }}
                    onBlur={(e) => {
                      (e.target as HTMLElement).style.borderColor = "var(--border)";
                      (e.target as HTMLElement).style.boxShadow = "none";
                    }}
                  />
                </div>
              </Field>

              {/* Color picker */}
              <Field label="Color" icon={Palette}>
                <div className="flex items-center gap-3 flex-wrap">
                  {EVENT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => setColor(c.value)}
                      title={c.label}
                      className="group relative w-9 h-9 rounded-xl transition-all duration-150"
                      style={{
                        background: c.value,
                        boxShadow: color === c.value
                          ? `0 0 0 2px var(--bg-surface), 0 0 0 4px ${c.value}`
                          : "none",
                        transform: color === c.value ? "scale(1.15)" : "scale(1)",
                      }}
                    >
                      {color === c.value && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-2 h-2 rounded-full bg-white" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {/* ── REPEAT TAB ── */}
          {tab === "repeat" && (
            <div className="space-y-5">
              {/* Toggle */}
              <div
                className="flex items-center justify-between p-4 rounded-xl"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
              >
                <div className="flex items-center gap-3">
                  <Repeat size={16} style={{ color: repeats ? "var(--accent-cyan)" : "var(--text-muted)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                    Repeating event
                  </span>
                </div>
                <button
                  onClick={() => setRepeats(!repeats)}
                  className="relative w-11 h-6 rounded-full transition-colors duration-200"
                  style={{ background: repeats ? "var(--accent-primary)" : "var(--border)" }}
                >
                  <div
                    className="absolute top-1 w-4 h-4 rounded-full bg-white transition-transform duration-200"
                    style={{ transform: repeats ? "translateX(22px)" : "translateX(2px)" }}
                  />
                </button>
              </div>

              {repeats && (
                <div className="space-y-5 animate-fade-in">
                  {/* Frequency */}
                  <Field label="Frequency">
                    <div className="grid grid-cols-3 gap-2">
                      {["daily", "weekly", "monthly"].map((freq) => (
                        <button
                          key={freq}
                          onClick={() => setRepeatFreq(freq)}
                          className="py-2.5 rounded-xl text-sm font-medium capitalize transition-all"
                          style={{
                            background: repeatFreq === freq ? "var(--accent-primary)" : "var(--bg-elevated)",
                            color: repeatFreq === freq ? "white" : "var(--text-muted)",
                            border: `1px solid ${repeatFreq === freq ? "var(--accent-primary)" : "var(--border)"}`,
                            boxShadow: repeatFreq === freq ? "0 4px 12px rgba(99,102,241,0.35)" : "none",
                          }}
                        >
                          {freq}
                        </button>
                      ))}
                    </div>
                  </Field>

                  {/* Days of week (weekly only) */}
                  {repeatFreq === "weekly" && (
                    <Field label="Repeat on">
                      <div className="flex gap-2 flex-wrap">
                        {DAYS.map((day, idx) => (
                          <button
                            key={day}
                            onClick={() => toggleRepeatDay(idx)}
                            className="w-10 h-10 rounded-xl text-xs font-semibold transition-all"
                            style={{
                              background: repeatDays.includes(idx) ? "var(--accent-primary)" : "var(--bg-elevated)",
                              color: repeatDays.includes(idx) ? "white" : "var(--text-muted)",
                              border: `1px solid ${repeatDays.includes(idx) ? "var(--accent-primary)" : "var(--border)"}`,
                            }}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </Field>
                  )}

                  {/* End condition */}
                  <Field label="Ends">
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {(["never", "date", "count"] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => setRepeatEndType(t)}
                          className="py-2.5 rounded-xl text-xs font-medium capitalize transition-all"
                          style={{
                            background: repeatEndType === t ? "rgba(99,102,241,0.15)" : "var(--bg-elevated)",
                            color: repeatEndType === t ? "var(--accent-primary)" : "var(--text-muted)",
                            border: `1px solid ${repeatEndType === t ? "var(--accent-primary)" : "var(--border)"}`,
                          }}
                        >
                          {t === "never" ? "Never" : t === "date" ? "On date" : "After N"}
                        </button>
                      ))}
                    </div>
                    {repeatEndType === "date" && (
                      <input
                        type="date"
                        value={repeatEndDate}
                        onChange={(e) => setRepeatEndDate(e.target.value)}
                        style={inputStyle}
                        onFocus={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent-primary)"; }}
                        onBlur={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                      />
                    )}
                    {repeatEndType === "count" && (
                      <input
                        type="number"
                        min={1}
                        value={repeatCount || ""}
                        onChange={(e) => setRepeatCount(Number(e.target.value) || null)}
                        placeholder="Number of occurrences"
                        style={inputStyle}
                        onFocus={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent-primary)"; }}
                        onBlur={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                      />
                    )}
                  </Field>
                </div>
              )}

              {!repeats && (
                <div className="flex flex-col items-center gap-3 py-10" style={{ color: "var(--text-dim)" }}>
                  <Repeat size={32} />
                  <p className="text-sm">Toggle repeat to set a schedule</p>
                </div>
              )}
            </div>
          )}

          {/* ── CONTACTS TAB ── */}
          {tab === "contacts" && (
            <div className="space-y-4">
              {/* Selected contacts */}
              {selectedContacts.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedContacts.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                      style={{ background: "rgba(139,92,246,0.15)", border: "1px solid rgba(139,92,246,0.3)", color: "var(--accent-purple)" }}
                    >
                      <div className="w-4 h-4 rounded-full flex items-center justify-center text-xs text-white"
                        style={{ background: "var(--accent-secondary)", fontSize: "9px" }}>
                        {c.name[0].toUpperCase()}
                      </div>
                      {c.name}
                      <button onClick={() => toggleContact(c.id)}
                        className="hover:text-red-400 transition-colors ml-0.5">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--text-dim)", pointerEvents: "none" }} />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts..."
                  style={{ ...inputStyle, paddingLeft: "38px" }}
                  onFocus={(e) => {
                    (e.target as HTMLElement).style.borderColor = "var(--accent-primary)";
                    (e.target as HTMLElement).style.boxShadow = "0 0 0 3px rgba(99,102,241,0.12)";
                  }}
                  onBlur={(e) => {
                    (e.target as HTMLElement).style.borderColor = "var(--border)";
                    (e.target as HTMLElement).style.boxShadow = "none";
                  }}
                />
              </div>

              {/* Contact list */}
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid var(--border-subtle)", maxHeight: "240px", overflowY: "auto" }}
              >
                {(searchQuery ? filteredContacts : contacts).length === 0 ? (
                  <div className="py-8 flex flex-col items-center gap-2" style={{ color: "var(--text-dim)" }}>
                    <Users size={24} />
                    <p className="text-sm">{searchQuery ? "No contacts found" : "No contacts yet"}</p>
                  </div>
                ) : (
                  (searchQuery ? filteredContacts : contacts).map((c, i, arr) => {
                    const isSelected = selectedContactIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        onClick={() => toggleContact(c.id)}
                        className="w-full text-left flex items-center gap-3 px-4 py-3 transition-colors"
                        style={{
                          background: isSelected ? "rgba(99,102,241,0.08)" : "transparent",
                          borderBottom: i < arr.length - 1 ? "1px solid var(--border-subtle)" : "none",
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent";
                        }}
                      >
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-white flex-shrink-0"
                          style={{ background: isSelected ? "var(--accent-primary)" : "var(--bg-panel)" }}
                        >
                          {c.name[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: isSelected ? "var(--accent-primary)" : "var(--text-primary)" }}>
                            {c.name}
                          </p>
                          <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{c.email}</p>
                        </div>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ background: "var(--accent-primary)" }}>
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div>
            {isEdit && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-colors"
                style={{ color: "var(--accent-red)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(244,63,94,0.1)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <Trash2 size={15} />
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="btn-ghost px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !title || !startTime || !endTime}
              className="btn-primary px-6 py-2 text-sm"
            >
              {saving ? "Saving..." : isEdit ? "Update" : "Create Event"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
