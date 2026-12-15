import axios from "axios";
import type {
  Contact,
  ContactCreateData,
  ContactUpdateData,
  Event,
  EventCreateData,
  EventUpdateData,
  JournalEntry,
  JournalKind,
  Objective,
  Subtask,
  Task,
  TaskDetail,
  TaskCreateData,
  TaskUpdateData,
} from "../types";

const client = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "",
  withCredentials: true,
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export async function getEvents(startDate?: string, endDate?: string): Promise<Event[]> {
  const params: Record<string, string> = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  const { data } = await client.get<Event[]>("/api/events", { params });
  return data;
}

export async function createEvent(eventData: EventCreateData): Promise<Event> {
  const { data } = await client.post<Event>("/api/events", eventData);
  return data;
}

export async function updateEvent(id: string, eventData: EventUpdateData): Promise<Event> {
  const { data } = await client.put<Event>(`/api/events/${id}`, eventData);
  return data;
}

export async function rescheduleEvent(id: string, times: { start_time: string; end_time: string }): Promise<Event> {
  const { data } = await client.patch<Event>(`/api/events/${id}/reschedule`, times);
  return data;
}

export async function deleteEvent(id: string): Promise<void> {
  await client.delete(`/api/events/${id}`);
}

export async function getContacts(): Promise<Contact[]> {
  const { data } = await client.get<Contact[]>("/api/contacts");
  return data;
}

export async function createContact(contactData: ContactCreateData): Promise<Contact> {
  const { data } = await client.post<Contact>("/api/contacts", contactData);
  return data;
}

export async function updateContact(id: string, contactData: ContactUpdateData): Promise<Contact> {
  const { data } = await client.put<Contact>(`/api/contacts/${id}`, contactData);
  return data;
}

export async function deleteContact(id: string): Promise<void> {
  await client.delete(`/api/contacts/${id}`);
}


export type TaskView = "today" | "upcoming" | "inbox" | "done" | "all";

export async function getTasks(view: TaskView = "all"): Promise<Task[]> {
  const { data } = await client.get<Task[]>("/api/tasks", { params: { view } });
  return data;
}

export async function createTask(body: TaskCreateData): Promise<Task> {
  const { data } = await client.post<Task>("/api/tasks", body);
  return data;
}

export async function updateTask(id: string, body: TaskUpdateData): Promise<Task> {
  const { data } = await client.put<Task>(`/api/tasks/${id}`, body);
  return data;
}

export async function deleteTask(id: string): Promise<void> {
  await client.delete(`/api/tasks/${id}`);
}

export async function getDayTasks(date: string): Promise<Task[]> {
  const { data } = await client.get<Task[]>("/api/tasks", { params: { view: "day", on: date } });
  return data;
}

export async function getRangeTasks(start: string, end: string): Promise<Task[]> {
  const { data } = await client.get<Task[]>("/api/tasks", { params: { view: "range", start, end } });
  return data;
}

export async function getObjectives(weekStart: string): Promise<Objective[]> {
  const { data } = await client.get<Objective[]>("/api/objectives", { params: { week_start: weekStart } });
  return data;
}

export async function createObjective(title: string, weekStart: string): Promise<Objective> {
  const { data } = await client.post<Objective>("/api/objectives", { title, week_start: weekStart });
  return data;
}

export async function updateObjective(id: string, body: { title?: string; completed?: boolean }): Promise<Objective> {
  const { data } = await client.put<Objective>(`/api/objectives/${id}`, body);
  return data;
}

export async function deleteObjective(id: string): Promise<void> {
  await client.delete(`/api/objectives/${id}`);
}

export async function getTask(id: string): Promise<TaskDetail> {
  const { data } = await client.get<TaskDetail>(`/api/tasks/${id}`);
  return data;
}

export async function startTimer(id: string): Promise<Task> {
  const { data } = await client.post<Task>(`/api/tasks/${id}/timer/start`);
  return data;
}

export async function stopTimer(id: string): Promise<Task> {
  const { data } = await client.post<Task>(`/api/tasks/${id}/timer/stop`);
  return data;
}

export async function addSubtask(taskId: string, title: string): Promise<Subtask> {
  const { data } = await client.post<Subtask>(`/api/tasks/${taskId}/subtasks`, { title });
  return data;
}

export async function updateSubtask(id: string, body: { title?: string; completed?: boolean }): Promise<Subtask> {
  const { data } = await client.put<Subtask>(`/api/tasks/subtasks/${id}`, body);
  return data;
}

export async function deleteSubtask(id: string): Promise<void> {
  await client.delete(`/api/tasks/subtasks/${id}`);
}

export async function getJournal(kind: JournalKind, periodStart: string): Promise<JournalEntry> {
  const { data } = await client.get<JournalEntry>("/api/journal", { params: { kind, period_start: periodStart } });
  return data;
}

export async function saveJournal(
  kind: JournalKind,
  periodStart: string,
  body: { content?: string; completed?: boolean }
): Promise<JournalEntry> {
  const { data } = await client.put<JournalEntry>("/api/journal", { kind, period_start: periodStart, ...body });
  return data;
}

export async function getBacklog(): Promise<Task[]> {
  return getTasks("inbox");
}

// ── AI day planner ──────────────────────────────────────────────────────────

export interface PlanItem {
  task_id: string;
  title: string;
  reason: string;
}

export interface PlanEstimate extends PlanItem {
  minutes: number;
}

export interface PlanSuggestion {
  verdict: "fits" | "tight" | "overcommitted";
  numbers: {
    window_start: string;
    window_end: string;
    planned_minutes: number;
    busy_minutes: number;
    free_minutes: number;
    missing_estimates: number;
  };
  summary: string;
  order: PlanItem[];
  defer: PlanItem[];
  pull: PlanItem[];
  estimates: PlanEstimate[];
  notes: string[];
}

export async function planStatus(): Promise<{ configured: boolean }> {
  const { data } = await client.get<{ configured: boolean }>("/api/plan/status");
  return data;
}

export async function suggestPlan(date: string): Promise<PlanSuggestion> {
  const { data } = await client.post<PlanSuggestion>("/api/plan/suggest", { date }, { timeout: 90000 });
  return data;
}

export async function applyPlan(body: {
  date: string;
  order: string[];
  defer: string[];
  pull: string[];
  estimates: { task_id: string; minutes: number }[];
}): Promise<{ updated: number }> {
  const { data } = await client.post<{ updated: number }>("/api/plan/apply", body);
  return data;
}

// ── Chat assistant & invitations ────────────────────────────────────────────

export interface InviteDraft {
  contact_id: string | null; // null when the address was typed straight into the chat
  contact_name: string;
  contact_email: string;
  topic: string;
  start: string; // YYYY-MM-DDTHH:MM, IST
  end: string;
  subject: string;
  body: string;
  meet_link: string;
}

export interface AssistantReply {
  type: "reply" | "invite_draft";
  text: string;
  draft?: InviteDraft;
}

export async function assistantStatus(): Promise<{ configured: boolean; meet_link: string }> {
  const { data } = await client.get<{ configured: boolean; meet_link: string }>("/api/assistant/status");
  return data;
}

export async function assistantChat(messages: { role: "user" | "assistant"; content: string }[]): Promise<AssistantReply> {
  const { data } = await client.post<AssistantReply>("/api/assistant/chat", { messages }, { timeout: 90000 });
  return data;
}

export async function sendInvite(d: Pick<InviteDraft, "contact_id" | "contact_name" | "contact_email" | "topic" | "start" | "end" | "subject" | "body">): Promise<{ event_id: string; sent_to: string }> {
  const { data } = await client.post<{ event_id: string; sent_to: string }>("/api/assistant/invites", d, { timeout: 60000 });
  return data;
}
