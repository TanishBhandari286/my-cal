export interface Contact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  created_at: string;
}

export type CompletionStatus = "pending" | "completed" | "missed";

export interface Event {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  meet_link?: string;
  color: string;
  completion_status: CompletionStatus;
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

// Mirrors backend/services/event_colors.py EVENT_COLORS — a curated 7-color
// jewel-tone set validated for the dark calendar surface (see that file for
// the accessibility notes).
export const EVENT_COLORS = [
  { value: "#6d83f0", label: "Indigo" },
  { value: "#e0607a", label: "Rose" },
  { value: "#c2872b", label: "Amber" },
  { value: "#1fa87a", label: "Emerald" },
  { value: "#9868c9", label: "Amethyst" },
  { value: "#0d9a92", label: "Teal" },
  { value: "#c97a4a", label: "Terracotta" },
];
