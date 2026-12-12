export interface Contact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  created_at: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  meet_link?: string;
  color: string;
  recurrence_rule?: string;
  recurrence_end?: string;
  contacts: Contact[];
  created_at: string;
  updated_at?: string;
}

export interface AIMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export interface EventCreateData {
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  meet_link?: string;
  color?: string;
  recurrence_rule?: string;
  recurrence_end?: string;
  contact_ids: string[];
}

export interface EventUpdateData {
  title?: string;
  description?: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  meet_link?: string;
  color?: string;
  recurrence_rule?: string;
  recurrence_end?: string;
  contact_ids?: string[];
}

export interface ContactCreateData {
  name: string;
  email: string;
  phone?: string;
}

export interface ContactUpdateData {
  name?: string;
  email?: string;
  phone?: string;
}

export interface Task {
  id: string;
  title: string;
  notes?: string | null;
  due_date?: string | null; // YYYY-MM-DD
  priority: number; // 0 none, 1 low, 2 medium, 3 high
  estimate_minutes?: number | null;
  tag?: string | null;
  actual_seconds?: number;
  position?: number | null;
  timer_started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
}

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  completed_at?: string | null;
  created_at: string;
}

export interface TaskDetail extends Task {
  subtasks: Subtask[];
}

export type JournalKind = "daily_plan" | "weekly_plan" | "weekly_review";

export interface JournalEntry {
  kind: JournalKind;
  period_start: string;
  content: string;
  completed_at?: string | null;
}

export interface TaskCreateData {
  title: string;
  notes?: string;
  due_date?: string | null;
  priority?: number;
  estimate_minutes?: number | null;
  tag?: string | null;
}

export interface TaskUpdateData {
  title?: string;
  notes?: string | null;
  due_date?: string | null;
  priority?: number;
  estimate_minutes?: number | null;
  tag?: string | null;
  completed?: boolean;
}

export interface Objective {
  id: string;
  title: string;
  week_start: string; // Monday, YYYY-MM-DD
  completed_at?: string | null;
  created_at: string;
}

export const EVENT_COLORS = [
  { value: "#7aa2f7", label: "Blue" },
  { value: "#bb9af7", label: "Purple" },
  { value: "#7dcfff", label: "Cyan" },
  { value: "#9ece6a", label: "Green" },
  { value: "#f7768e", label: "Red" },
  { value: "#e0af68", label: "Yellow" },
];
