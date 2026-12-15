"""The chat assistant: answers questions about the day and drafts meeting invitations.

The model only ever *drafts*. Every id it returns is checked against real contacts, times are validated, and
the draft's greeting and sign-off are enforced here, so an invitation is always cordial and well-formed.
Nothing is sent until the user confirms in the UI (see routers/assistant.py).
"""

import json
import os
import re
from datetime import datetime, timedelta
from uuid import UUID

import pytz
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Contact, Event, Task
from services import llm
from services.plan_service import _extract_json

IST = pytz.timezone("Asia/Kolkata")
PROMPT_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts", "assistant.md")
FALLBACK_PROMPT = (
    "You are a planner assistant. Reply with ONLY JSON: {\"type\":\"reply\",\"text\":\"...\"} or an invite object "
    "{\"type\":\"invite\",\"contact_id\":...,\"topic\":...,\"start\":\"YYYY-MM-DDTHH:MM\",\"duration_minutes\":45,"
    "\"subject\":...,\"body\":...}. Use only the given contacts. Ask for a time if none was given."
)
MAX_TURNS = 12


class AssistantError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.message = message
        self.status = status


from services.email_templates import meet_link  # noqa: E402  (one permanent link for every invitation)


def system_prompt() -> str:
    try:
        with open(PROMPT_FILE, encoding="utf-8") as f:
            text = f.read().strip()
        if text:
            return text
    except OSError as e:
        print(f"[ASSISTANT] Could not read prompt file: {e}")
    return FALLBACK_PROMPT


async def _context(db: AsyncSession, user_name: str) -> dict:
    now = datetime.now(IST)
    contacts = (await db.execute(select(Contact).order_by(Contact.name))).scalars().all()
    tasks = (
        await db.execute(
            select(Task)
            .where(Task.completed_at.is_(None), Task.due_date.is_not(None), Task.due_date <= now.date())
            .order_by(Task.due_date, Task.created_at)
            .limit(20)
        )
    ).scalars().all()
    events = (
        await db.execute(
            select(Event)
            .where(Event.end_time >= now, Event.start_time <= now + timedelta(days=7))
            .order_by(Event.start_time)
            .limit(20)
        )
    ).scalars().all()
    return {
        "user_name": user_name,
        "now_ist": now.strftime("%Y-%m-%d %H:%M (%A)"),
        "contacts": [{"id": str(c.id), "name": c.name, "email": c.email} for c in contacts],
        "open_tasks": [
            {"title": t.title, "due": t.due_date.isoformat(), "estimate_minutes": t.estimate_minutes} for t in tasks
        ],
        "upcoming_events": [
            {
                "title": e.title,
                "start": e.start_time.astimezone(IST).strftime("%Y-%m-%d %H:%M"),
                "end": e.end_time.astimezone(IST).strftime("%H:%M"),
            }
            for e in events
        ],
    }


def _clean_history(messages: list[dict]) -> list[dict]:
    out = []
    for m in messages[-MAX_TURNS:]:
        role = m.get("role")
        content = str(m.get("content", "")).strip()[:2000]
        if role in ("user", "assistant") and content:
            out.append({"role": role, "content": content})
    return out


def _first_name(name: str) -> str:
    return (name.strip().split() or ["there"])[0]


def _parse_start(raw: str) -> datetime | None:
    try:
        dt = datetime.fromisoformat(str(raw).strip())
    except ValueError:
        return None
    return dt.astimezone(IST) if dt.tzinfo else IST.localize(dt)


# "tomorrow", "tonight", "next week": true when written, wrong when the recipient reads it later
_EMAIL = re.compile(r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]{2,}$")
_RELATIVE_DAY = re.compile(r"[,\s]*\b(today|tonight|tomorrow|this (?:morning|afternoon|evening)|next (?:week|month))\b[,]?", re.IGNORECASE)


def _finish_body(body: str, contact_name: str, sender: str) -> str:
    """Make sure the message opens with a greeting, closes with the sender's name, and has no relative dates."""
    body = _RELATIVE_DAY.sub("", body.strip()).replace(" ,", ",").replace("  ", " ")
    if not re.match(r"^(hi|hello|hey|dear)\b", body, re.IGNORECASE):
        body = f"Hi {_first_name(contact_name)},\n\n{body}"
    if not re.search(rf"\b{re.escape(sender)}\s*$", body):
        body = f"{body}\n\nWarm regards,\n{sender}"
    return body


def validate(raw: dict, ctx: dict, sender: str | None = None) -> dict:
    """Turn the model's JSON into a safe response dict: {type:'reply',text} or {type:'invite_draft',draft}."""
    if raw.get("type") != "invite":
        text = str(raw.get("text") or "").strip() or "I'm not sure how to help with that."
        return {"type": "reply", "text": text[:1200]}

    by_id = {c["id"]: c for c in ctx["contacts"]}
    contact = by_id.get(str(raw.get("contact_id") or ""))
    if not contact:
        email = str(raw.get("email") or "").strip().lower()
        if not _EMAIL.match(email):
            return {"type": "reply", "text": "I couldn't find that person in your contacts. Send me their email address, or add them on the Contacts page."}
        known = next((c for c in ctx["contacts"] if c["email"].lower() == email), None)
        if known:
            contact = known
        else:
            name = str(raw.get("name") or "").strip()[:80] or re.split(r"[._\-+\d]", email.split("@")[0])[0].capitalize() or "there"
            contact = {"id": None, "name": name, "email": email}

    start = _parse_start(raw.get("start", ""))
    if start is None:
        return {"type": "reply", "text": f"When should I set the meeting with {_first_name(contact['name'])} for?"}
    if start < datetime.now(IST) - timedelta(minutes=10):
        return {"type": "reply", "text": "That time has already passed. What time should I use instead?"}

    try:
        minutes = int(raw.get("duration_minutes") or 45)
    except (TypeError, ValueError):
        minutes = 45
    minutes = min(480, max(15, minutes))
    end = start + timedelta(minutes=minutes)

    topic = str(raw.get("topic") or "").strip()[:120] or "A quick catch-up"
    subject = str(raw.get("subject") or "").strip()[:150] or f"Invitation: {topic}"
    sender = sender or ctx.get("user_name") or "Me"
    body = _finish_body(str(raw.get("body") or ""), contact["name"], sender)[:2500]

    return {
        "type": "invite_draft",
        "text": f"Here's a draft invite for {_first_name(contact['name'])}. Review it, then send.",
        "draft": {
            "contact_id": contact["id"],
            "contact_name": contact["name"],
            "contact_email": contact["email"],
            "topic": topic,
            "start": start.strftime("%Y-%m-%dT%H:%M"),
            "end": end.strftime("%Y-%m-%dT%H:%M"),
            "subject": subject,
            "body": body,
            "meet_link": meet_link(),
        },
    }


async def chat(db: AsyncSession, messages: list[dict], username: str | None = None) -> dict:
    if not llm.is_configured():
        raise AssistantError("The assistant isn't configured yet (LLM_BASE_URL and LLM_API_KEY).", 503)
    history = _clean_history(messages)
    if not history or history[-1]["role"] != "user":
        raise AssistantError("Send a message first.", 422)

    from services.email_templates import display_name

    ctx = await _context(db, display_name(username))
    prompt = [
        {"role": "system", "content": system_prompt().replace("{user}", ctx["user_name"])},
        {"role": "system", "content": "Current data:\n" + json.dumps(ctx, ensure_ascii=False)},
        *history,
    ]
    try:
        text = await llm.complete(prompt)
    except Exception as e:
        print(f"[ASSISTANT] LLM request failed: {type(e).__name__}: {e}")
        raise AssistantError("The AI service didn't respond. Try again in a moment.")

    try:
        raw = _extract_json(text)
    except Exception:
        # a model that answered in plain text: show it rather than failing
        print(f"[ASSISTANT] Non-JSON output, showing as text: {text[:200]!r}")
        return {"type": "reply", "text": text.strip()[:1200] or "Sorry, I couldn't make sense of that. Try again."}
    return validate(raw, ctx)
