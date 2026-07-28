import json
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

import pytz
from openai import AsyncOpenAI

from services.ai_providers import get_provider

IST = pytz.timezone("Asia/Kolkata")

# ── Tool definitions for OpenAI function calling ────────────────────────────

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "create_event",
            "description": (
                "Create a new calendar event. Use this when the user asks to schedule, "
                "add, or create an event. Always confirm the action in your text reply."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Event title"},
                    "start_time": {
                        "type": "string",
                        "description": "ISO 8601 datetime string in IST, e.g. 2026-07-23T14:00:00+05:30",
                    },
                    "end_time": {
                        "type": "string",
                        "description": "ISO 8601 datetime string in IST. If not specified, default to 1 hour after start.",
                    },
                   "description": {"type": "string", "description": "Optional event description"},
                    "location": {"type": "string", "description": "Optional location"},
                    "meet_link": {
                        "type": "string",
                        "description": "Google Meet link. Use https://meet.tanish.cloud for any meeting with contacts.",
                    },
                    "contact_ids": {
                         "type": "array",
                         "items": {"type": "string"},
                         "description": "List of contact UUIDs to invite. When scheduling a meeting with someone by name, look them up from the contacts data and include their id here.",
                     },
                     "email_subject": {
                         "type": "string",
                         "description": "Professional email subject line for the invitation. REQUIRED when contact_ids are provided. Write a concise, polished subject that reflects the purpose of the meeting, e.g. 'Kubernetes Deep Dive — Collaborative Study Session'.",
                     },
                     "email_body": {
                         "type": "string",
                         "description": "Professional email body text for the invitation. REQUIRED when contact_ids are provided. Write 2-3 sentences in polished, professional language describing what the meeting is about, what will be covered, and why it matters. Do NOT include dates, times, or links in this text — those are rendered separately.",
                     },
                },
                "required": ["title", "start_time", "end_time"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_event",
            "description": (
                "Update an existing calendar event. Use when the user wants to change "
                "the title, time, description, or location of an event. "
                "You must have the event id from the calendar data."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "event_id": {"type": "string", "description": "UUID of the event to update"},
                    "title": {"type": "string", "description": "New title (optional)"},
                    "start_time": {"type": "string", "description": "New start ISO 8601 datetime (optional)"},
                    "end_time": {"type": "string", "description": "New end ISO 8601 datetime (optional)"},
                    "description": {"type": "string", "description": "New description (optional)"},
                    "location": {"type": "string", "description": "New location (optional)"},
                },
                "required": ["event_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_event",
            "description": (
                "Delete a calendar event permanently. Only call this when the user "
                "explicitly asks to delete, remove, or cancel an event. "
                "You must have the event id from the calendar data."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "event_id": {"type": "string", "description": "UUID of the event to delete"},
                },
                "required": ["event_id"],
            },
        },
    },
]


# ── Context builder ──────────────────────────────────────────────────────────

def build_context(events, contacts) -> str:
    """Build a structured JSON summary of all calendar data for the AI prompt."""
    now = datetime.now(IST)
    today_str = now.strftime("%Y-%m-%d")
    week_number = now.isocalendar()[1]
    current_week = f"{now.year}-W{week_number:02d}"

    events_data = []
    events_by_week = defaultdict(list)
    upcoming_today = []
    this_week_hours = 0.0
    this_week_count = 0

    for ev in events:
        start = ev.start_time.astimezone(IST) if ev.start_time.tzinfo else IST.localize(ev.start_time)
        end = ev.end_time.astimezone(IST) if ev.end_time.tzinfo else IST.localize(ev.end_time)
        duration_hours = (end - start).total_seconds() / 3600

        is_this_week = start.isocalendar()[1] == week_number and start.year == now.year
        if is_this_week:
            this_week_count += 1
            this_week_hours += duration_hours

        if start.date().isoformat() == today_str and end > now:
            upcoming_today.append({
                "title": ev.title,
                "start_time": start.isoformat(),
                "end_time": end.isoformat(),
                "location": ev.location,
            })

        entry = {
            "id": str(ev.id),
            "title": ev.title,
            "description": ev.description,
            "start_time": start.isoformat(),
            "end_time": end.isoformat(),
            "duration_minutes": duration_hours * 60,
            "duration_hours": round(duration_hours, 2),
            "week_number": start.isocalendar()[1],
            "day_of_week": start.strftime("%A"),
            "location": ev.location,
            "meet_link": ev.meet_link,
            "contacts": [{"name": c.name, "email": c.email} for c in ev.contacts],
            "is_past": end < now,
            "is_upcoming": start > now,
            "is_today": start.date().isoformat() == today_str,
        }
        events_data.append(entry)

        week_key = f"{start.year}-W{start.isocalendar()[1]:02d}"
        events_by_week[week_key].append(entry)

    contacts_data = [
        {"id": str(c.id), "name": c.name, "email": c.email, "phone": c.phone}
        for c in contacts
    ]

    return json.dumps({
        "summary": {
            "today": today_str,
            "current_datetime_ist": now.isoformat(),
            "current_week": current_week,
            "total_events_this_week": this_week_count,
            "total_hours_this_week": round(this_week_hours, 2),
            "upcoming_today": upcoming_today,
            "contacts_count": len(contacts_data),
        },
        "total_events": len(events_data),
        "total_contacts": len(contacts_data),
        "events_by_week": dict(events_by_week),
        "events": events_data,
        "contacts": contacts_data,
    }, indent=2)


# ── Main query function ──────────────────────────────────────────────────────

async def query_calendar(
    message: str,
    events,
    contacts,
    api_key: str,
    history: list[dict] | None = None,
    provider: str = "openai",
) -> dict[str, Any]:
    """Query the user's chosen LLM provider with optional function-calling for CRUD operations.

    Args:
        api_key: The calling user's own API key (BYOK) for their chosen provider.
        history: Prior turns as [{"role": "user"|"assistant", "content": str}, ...],
            oldest first, giving the model memory of the conversation so far.
        provider: "openai" or "deepseek" — selects the API endpoint and model.

    Returns:
        dict with keys:
            - answer: str — natural language response
            - tool_calls: list of {name, args} dicts for the router to execute
    """
    provider_cfg = get_provider(provider)

    if not api_key:
        return {
            "answer": f"Add your {provider_cfg['label']} API key in Settings to use the AI assistant.",
            "tool_calls": [],
        }

    context = build_context(events, contacts)
    now_ist = datetime.now(IST)

    system_prompt = (
        "You are a personal calendar assistant with full read and write access to the user's calendar.\n"
        "Today's date/time (IST): " + now_ist.strftime("%A, %B %d, %Y at %I:%M %p %Z") + "\n\n"
        "CAPABILITIES:\n"
        "- Answer questions about existing events\n"
        "- Create new events using the create_event tool\n"
        "- Update existing events using the update_event tool (requires the event id from the data)\n"
        "- Delete events using the delete_event tool (requires the event id from the data)\n\n"
        "CONTACTS:\n"
        "- The contacts list contains people the user knows — name, email, and id for each.\n"
        "- When the user says 'schedule a meeting with X' or 'set up a call with X', find X in the contacts list\n"
        "  and pass their id in the contact_ids parameter of create_event.\n"
        "- If you cannot find the person in contacts, tell the user and ask them to add the contact first.\n"
        "- When creating an event with contacts (a meeting), ALWAYS include meet_link: 'https://meet.tanish.cloud'.\n"
        "- For events without contacts (personal reminders), do NOT include meet_link.\n"
        "- Whenever contact_ids is non-empty, you MUST also write email_subject and email_body yourself, "
        "tailored to what the user actually asked for. Infer the purpose from the request (e.g. 'an hour of "
        "kubernetes study with X' implies a focused, collaborative study session on Kubernetes) and write with "
        "good vocabulary and a professional but warm tone. Never use placeholder or generic text like 'Meeting' "
        "or 'Let's sync up' — be specific about the topic. Do not restate the date, time, or link in email_body; "
        "the email template renders those separately.\n\n"
        "RULES:\n"
        "- For time calculations, use duration_hours field for accuracy\n"
        "- All times in the calendar data are IST; always create events in IST (offset +05:30)\n"
        "- When the user says 'tomorrow', use the next calendar day from today\n"
        "- If an end time is not specified, default to 1 hour after start\n"
        "- After calling a tool, confirm what you did in a friendly, concise message\n"
        "- If you cannot find an event to update/delete, say so clearly\n"
        "- Do not hallucinate event ids — only use ids present in the calendar data\n"
        "- If the user says a task is productive or uses words like 'productive', 'work', 'study', "
        "'learn', 'focus', 'deep work', 'coding', 'project', 'meeting', 'standup', 'planning' — "
        "append ' #productive' to the event title so it counts toward the productivity score.\n"
        "- IMPORTANT: Do NOT add #productive for casual/recreational events: exercise, gym, sports, "
        "social, movie, lunch, brunch, dinner, grocery, party, entertainment, games, relaxation, "
        "shopping, travel. These are not productive. Only add the tag for work/study/career activities."
    )

    client = AsyncOpenAI(api_key=api_key, base_url=provider_cfg["base_url"], timeout=20.0)

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history or [])
    messages.append({
        "role": "user",
        "content": f"Calendar data:\n{context}\n\nUser request: {message}",
    })

    try:
        response = await client.chat.completions.create(
            model=provider_cfg["model"],
            max_tokens=1024,
            tools=TOOLS,
            tool_choice="auto",
            messages=messages,
        )
    except Exception as e:
        print(f"[AI] {provider_cfg['label']} request failed: {e}")
        return {
            "answer": f"Couldn't reach {provider_cfg['label']} with your API key — check that it's valid in Settings.",
            "tool_calls": [],
        }

    choice = response.choices[0]
    answer_text = choice.message.content or ""
    raw_tool_calls = []

    # Collect tool calls if the model decided to use them
    if choice.message.tool_calls:
        for tc in choice.message.tool_calls:
            try:
                args = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                args = {}
            raw_tool_calls.append({"name": tc.function.name, "args": args})

    return {"answer": answer_text, "tool_calls": raw_tool_calls}
