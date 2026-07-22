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

export const EVENT_COLORS = [
  { value: "#7aa2f7", label: "Blue" },
  { value: "#bb9af7", label: "Purple" },
  { value: "#7dcfff", label: "Cyan" },
  { value: "#9ece6a", label: "Green" },
  { value: "#f7768e", label: "Red" },
  { value: "#e0af68", label: "Yellow" },
];
