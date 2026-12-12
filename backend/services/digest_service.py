"""Daily digest email service: today's events and tasks."""

import asyncio
import os
from datetime import datetime, timedelta
from html import escape
from typing import List

import pytz
from dateutil.rrule import rrulestr
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from models import Event, Task
from services.email_service import email_configured, send_email

IST = pytz.timezone("Asia/Kolkata")

PRIORITY_LABELS = {3: "High", 2: "Medium", 1: "Low"}
PRIORITY_COLORS = {3: "#f7768e", 2: "#e0af68", 1: "#7aa2f7"}


def _get_day_range():
    """Get today's 00:00 to next 00:00 in IST."""
    now = datetime.now(IST)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return start, start + timedelta(days=1)


def _aware(dt: datetime) -> datetime:
    return dt.astimezone(IST) if dt.tzinfo else IST.localize(dt)


def _occurrences_today(events: List[Event], day_start: datetime, day_end: datetime) -> list[dict]:
    """Return today's occurrences, expanding recurring events."""
    items = []
    for ev in events:
        start, end = _aware(ev.start_time), _aware(ev.end_time)
        duration = end - start

        if ev.recurrence_rule:
            try:
                rule = rrulestr(ev.recurrence_rule, dtstart=start)
                hits = rule.between(day_start - duration, day_end, inc=True)
            except Exception:
                hits = [start]
            if ev.recurrence_end:
                limit = _aware(ev.recurrence_end)
                hits = [h for h in hits if h <= limit]
            occurrences = [(h, h + duration) for h in hits]
        else:
            occurrences = [(start, end)]

        for s, e in occurrences:
            if s < day_end and e > day_start:
                items.append({"title": ev.title, "start": s, "hours": duration.total_seconds() / 3600, "location": ev.location})

    items.sort(key=lambda i: i["start"])
    return items


def _section(title: str, body: str) -> str:
    return f"""
        <tr>
            <td style="padding:16px 24px;border-top:1px solid #2a2d5a">
                <h3 style="color:#e0af68;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin:0 0 8px 0">{title}</h3>
                {body}
            </td>
        </tr>"""


def _empty(text: str) -> str:
    return f'<p style="color:#a9b1d6;font-size:13px;margin:4px 0">{text}</p>'


def _build_digest_html(occurrences: list[dict], overdue: List[Task], due_today: List[Task], undated_count: int) -> str:
    """The daily digest, in the app's look (see services/email_templates.py)."""
    from services import email_templates as T

    day_start, _ = _get_day_range()

    def event_rows() -> str:
        out = []
        for o in occurrences:
            where = f'<div style="font-size:12px;font-weight:600;color:{T.DIM};padding:2px 0 0 10px">{escape(o["location"])}</div>' if o["location"] else ""
            mins = int(round(o["hours"] * 60))
            out.append(
                T.row(
                    f'<td style="padding:11px 0 11px 14px;width:64px;font-size:12px;font-weight:600;color:{T.MUTED};white-space:nowrap;vertical-align:top">{o["start"].strftime("%H:%M")}</td>'
                    f'<td style="padding:11px 8px;border-left:3px solid #4a9eff;font-size:14px;font-weight:600;color:{T.TEXT}">'
                    f'<span style="padding-left:10px">{escape(o["title"])}</span>{where}</td>'
                    f'<td style="padding:11px 14px 11px 0;text-align:right;vertical-align:top">{T.pill(T.fmt_estimate(mins), T.CHIP, T.MUTED, 3)}</td>'
                )
            )
        return "".join(out)

    def task_rows(tasks: List[Task], show_due: bool) -> str:
        out = []
        for t in tasks:
            chips = []
            if show_due:
                chips.append(f'<span style="font-size:12px;font-weight:700;color:{T.RED}">Overdue {t.due_date.strftime("%d %b")}</span>')
            if t.priority > 0:
                chips.append(T.pill("Priority", T.PURPLE_BG, T.PURPLE))
            if t.tag:
                chips.append(T.tag(t.tag))
            est = T.pill(T.fmt_estimate(t.estimate_minutes), T.CHIP, T.MUTED, 3) if t.estimate_minutes else ""
            out.append(
                T.row(
                    f'<td style="padding:11px 0 11px 14px;width:22px;font-size:17px;color:#5d5d66;vertical-align:middle">&#9675;</td>'
                    f'<td style="padding:11px 8px;font-size:14px;font-weight:600;color:{T.TEXT}">{escape(t.title)}</td>'
                    f'<td style="padding:11px 0;text-align:right;white-space:nowrap">{"&nbsp;&nbsp;".join(chips)}</td>'
                    f'<td style="padding:11px 14px 11px 10px;text-align:right;width:1%">{est}</td>'
                )
            )
        return "".join(out)

    sections = [T.section("Events", event_rows() if occurrences else T.empty("No events today."))]
    if overdue:
        sections.append(T.section("Overdue", task_rows(overdue, True)))
    sections.append(T.section("Today", task_rows(due_today, False) if due_today else T.empty("Nothing planned for today.")))

    all_tasks = list(overdue) + list(due_today)
    planned = sum(t.estimate_minutes or 0 for t in all_tasks)
    bits = [f"{len(all_tasks)} task{'s' if len(all_tasks) != 1 else ''}"]
    if planned:
        bits.append(f"{T.fmt_human(planned)} planned")
    bits.append(f"{len(occurrences)} event{'s' if len(occurrences) != 1 else ''}")
    summary = ", ".join(bits)

    cta = (
        f'<tr><td style="padding:26px 28px 0">{T.button("Open your day", T.app_url("/today"))}'
        + (
            f'<div style="padding-top:14px;font-size:13px;color:{T.DIM}">{undated_count} task{"s" if undated_count != 1 else ""} waiting in your backlog.</div>'
            if undated_count
            else ""
        )
        + "</td></tr>"
    )

    return T.shell(
        preheader=summary,
        title="Your day ahead",
        subtitle=f"{day_start.strftime('%A, %d %B')}  ·  {summary}",
        body="".join(sections) + cta,
        footer="Sent every morning by your planner.",
        sender=T.display_name(),
    )


async def generate_and_send_daily_digest(session_factory) -> dict:
    """Fetch today's events and tasks, build the digest, and send via SMTP.

    Returns:
        Dict with status, events_count and tasks_count.
    """
    digest_email = os.getenv("DIGEST_EMAIL", "")

    if not digest_email or not email_configured():
        print("[DIGEST] Email provider or DIGEST_EMAIL not configured; skipping.")
        return {"status": "skipped", "events_count": 0, "tasks_count": 0}

    day_start, day_end = _get_day_range()
    today = day_start.date()

    async with session_factory() as session:
        # Non-recurring events overlapping today, plus every recurring event (expanded in Python).
        ev_result = await session.execute(
            select(Event)
            .options(selectinload(Event.contacts))
            .where(
                or_(
                    Event.recurrence_rule.is_not(None),
                    (Event.start_time < day_end) & (Event.end_time > day_start),
                )
            )
        )
        events = ev_result.scalars().all()

        task_result = await session.execute(
            select(Task)
            .where(Task.completed_at.is_(None), Task.due_date <= today)
            .order_by(Task.due_date.asc(), Task.priority.desc(), Task.created_at.asc())
        )
        tasks = task_result.scalars().all()

        undated = (
            await session.execute(select(Task.id).where(Task.completed_at.is_(None), Task.due_date.is_(None)))
        ).scalars().all()

    occurrences = _occurrences_today(events, day_start, day_end)
    overdue = [t for t in tasks if t.due_date < today]
    due_today = [t for t in tasks if t.due_date == today]

    html_body = _build_digest_html(occurrences, overdue, due_today, len(undated))

    subject = f"Your day ahead — {day_start.strftime('%a %d %b')}"

    counts = {"events_count": len(occurrences), "tasks_count": len(tasks)}
    # send_email is blocking; keep it off the event loop.
    ok = await asyncio.to_thread(send_email, digest_email, subject, html_body)
    if ok:
        print(f"[DIGEST] Daily digest sent to {digest_email} — {counts}")
        return {"status": "sent", **counts}
    return {"status": "failed", **counts}
