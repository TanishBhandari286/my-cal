import axios from "axios";
import type {
  CompletionStatus,
  Contact,
  ContactCreateData,
  ContactUpdateData,
  Event,
  EventCreateData,
  EventUpdateData,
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

export async function getEvents(startDate?: string, endDate?: string, search?: string): Promise<Event[]> {
  const params: Record<string, string> = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  if (search) params.search = search;
  const { data } = await client.get<Event[]>("/api/events/", { params });
  return data;
}

export async function getEvent(id: string): Promise<Event> {
  const { data } = await client.get<Event>(`/api/events/${id}`);
  return data;
}

export async function createEvent(eventData: EventCreateData): Promise<Event> {
  const { data } = await client.post<Event>("/api/events/", eventData);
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

export async function setEventCompletion(id: string, status: CompletionStatus): Promise<Event> {
  const { data } = await client.patch<Event>(`/api/events/${id}/complete`, { completion_status: status });
  return data;
}

export async function getContacts(): Promise<Contact[]> {
  const { data } = await client.get<Contact[]>("/api/contacts/");
  return data;
}

export async function getContact(id: string): Promise<Contact> {
  const { data } = await client.get<Contact>(`/api/contacts/${id}`);
  return data;
}

export async function createContact(contactData: ContactCreateData): Promise<Contact> {
  const { data } = await client.post<Contact>("/api/contacts/", contactData);
  return data;
}

export async function updateContact(id: string, contactData: ContactUpdateData): Promise<Contact> {
  const { data } = await client.put<Contact>(`/api/contacts/${id}`, contactData);
  return data;
}

export async function deleteContact(id: string): Promise<void> {
  await client.delete(`/api/contacts/${id}`);
}

export interface AIAction {
  action: "created" | "updated" | "deleted" | "confirm_required" | "set_event_completion" | "failed" | string;
  event_id?: string;
  event_title?: string;
  message?: string;
  tool_name?: string;
  tool_args?: Record<string, unknown>;
}

export interface AIQueryResult {
  answer: string;
  actions: AIAction[];
}

export interface ChatMessageData {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions: AIAction[];
  created_at: string;
}

export async function getChatHistory(): Promise<ChatMessageData[]> {
  const { data } = await client.get<ChatMessageData[]>("/api/ai/history");
  return data;
}

export async function clearChatHistory(): Promise<void> {
  await client.delete("/api/ai/history");
}

export async function queryAI(message: string): Promise<AIQueryResult> {
  const { data } = await client.post<{ answer: string; actions: AIAction[] }>("/api/ai/query/", { message });
  return { answer: data.answer, actions: data.actions || [] };
}

export async function confirmAiAction(toolName: string, toolArgs: Record<string, unknown>): Promise<AIQueryResult> {
  const { data } = await client.post<{ answer: string; actions: AIAction[] }>("/api/ai/confirm", {
    tool_name: toolName,
    tool_args: toolArgs,
  });
  return { answer: data.answer, actions: data.actions || [] };
}

export interface ParsedEventResult {
  parsed_event: {
    title: string | null;
    start_time: string | null;
    end_time: string | null;
    description: string | null;
    location: string | null;
    mentioned_names: string[];
  };
  contact_ids: string[];
  unresolved_names: string[];
}

export async function parseNaturalEvent(text: string): Promise<ParsedEventResult> {
  const { data } = await client.post<ParsedEventResult>("/api/events/parse-natural/", { text });
  return data;
}

export async function sendDigestNow(): Promise<{ status: string; events_count: number }> {
  const { data } = await client.post<{ status: string; events_count: number }>("/api/digest/send-now/");
  return data;
}

export interface InsightsData {
  this_week: { events: number; hours: number; completed_hours: number };
  today: { events: number; hours: number; upcoming: number };
  all_time: { events: number; hours: number };
  daily_productivity_score: number;
  weekly_productivity_score: number;
  procrastination_score: number;
  productive_today_min: number;
  productive_week_min: number;
  missed_week_min: number;
  productive_this_week: number;
  productive_all_time: number;
  missed_this_week: number;
  productive_streak_days: number;
  avg_weekly_hours: number;
  busiest_day: string;
  peak_hour: string;
  weekly_hours: number[];
  hours_by_dow: number[];
  activity_by_hour: number[];
  events_by_month: Record<string, number>;
}

export async function getInsights(): Promise<InsightsData> {
  const { data } = await client.get<InsightsData>("/api/insights/");
  return data;
}

export type AIProvider = "openai" | "deepseek";

export interface ApiKeyStatus {
  has_key: boolean;
  masked: string | null;
  provider: AIProvider;
}

export async function getApiKeyStatus(): Promise<ApiKeyStatus> {
  const { data } = await client.get<ApiKeyStatus>("/api/settings/api-key");
  return data;
}

export async function setApiKey(apiKey: string, provider: AIProvider): Promise<ApiKeyStatus> {
  const { data } = await client.put<ApiKeyStatus>("/api/settings/api-key", { api_key: apiKey, provider });
  return data;
}

export async function deleteApiKey(): Promise<void> {
  await client.delete("/api/settings/api-key");
}

export interface GoogleCalendarStatus {
  connected: boolean;
  last_synced_at: string | null;
}

export async function getGoogleCalendarStatus(): Promise<GoogleCalendarStatus> {
  const { data } = await client.get<GoogleCalendarStatus>("/api/settings/google-calendar");
  return data;
}

export async function syncGoogleCalendarNow(): Promise<{ status: string; pushed: number; pulled: number; deleted: number }> {
  const { data } = await client.post("/api/settings/google-calendar/sync-now");
  return data;
}

export interface BannerStatus {
  has_custom_banner: boolean;
  url: string;
}

export async function getBannerStatus(): Promise<BannerStatus> {
  const { data } = await client.get<BannerStatus>("/api/settings/banner");
  return data;
}

export async function uploadBanner(file: File): Promise<BannerStatus> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await client.post<BannerStatus>("/api/settings/banner", formData);
  return data;
}

export async function deleteBanner(): Promise<void> {
  await client.delete("/api/settings/banner");
}

