"""Weekly digest email service — AI-written recap (BYOK) with a plain-stats fallback."""

import json
import logging
import os
import smtplib
from collections import defaultdict
from datetime import datetime, timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List, Optional

import pytz
from openai import AsyncOpenAI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Event, User
from routers.insights import compute_insights
from services.ai_providers import get_provider
from services.crypto_service import decrypt

IST = pytz.timezone("Asia/Kolkata")

logger = logging.getLogger(__name__)

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _get_week_range():
    """Get Monday 00:00 to Sunday 23:59 of the previous week in IST."""
    now = datetime.now(IST)
    this_monday = now - timedelta(days=now.weekday())
    this_monday = this_monday.replace(hour=0, minute=0, second=0, microsecond=0)
    prev_monday = this_monday - timedelta(days=7)
    prev_sunday = prev_monday + timedelta(days=6, hours=23, minutes=59, seconds=59)
    return prev_monday, prev_sunday


def _to_ist(dt):
    return dt.astimezone(IST) if dt.tzinfo else IST.localize(dt)


def _duration_h(ev: Event) -> float:
    return max((ev.end_time - ev.start_time).total_seconds() / 3600, 0)


def _is_productive(ev: Event) -> bool:
    return "#productive" in (ev.title or "").lower()


def _is_completed(ev: Event) -> bool:
    return ev.completion_status == "completed"


def _is_missed(ev: Event) -> bool:
    return ev.completion_status == "missed"


def _format_hours(h: float) -> str:
    return str(int(h)) if h == int(h) else f"{h:.1f}"


async def _generate_ai_recap(api_key: str, metrics: dict, provider: str = "openai") -> Optional[str]:
    """Ask the user's own BYOK key to write a short, warm recap from their metrics."""
    try:
        provider_cfg = get_provider(provider)
        client = AsyncOpenAI(api_key=api_key, base_url=provider_cfg["base_url"], timeout=20.0)
        prompt = (
            "You are a friendly personal assistant writing the intro of someone's weekly calendar "
            "digest email. Given these metrics (JSON), write 2-4 warm, specific sentences (plain text, "
            "no greeting, no sign-off) that interpret the numbers — call out patterns, productivity, or "
            "notable focus areas, and gently note anything worth attention. Don't just restate the "
            "numbers verbatim.\n\n"
            "Always ground the recap in the three headline numbers: `productive_hours_this_week`, "
            "`procrastination_hours_this_week` (hours of missed/crossed-off events), and "
            "`meetings_attended_this_week` — weave them into the narrative naturally rather than "
            "listing them.\n\n"
            "`activity_breakdown` lists this week's events by title with hours spent and whether they "
            "were marked productive — use it to call out SPECIFIC topics by name where it's genuinely "
            "notable (highest hours, a clear focus area, or a streak), e.g. 'Great work studying "
            "Kubernetes for 8 hours this week.' Only name topics that are actually in the data — never "
            "invent or guess at ones that aren't listed. If nothing stands out, it's fine to speak more "
            "generally instead of forcing a callout.\n\n"
            f"Metrics: {json.dumps(metrics)}"
        )
        response = await client.chat.completions.create(
            model=provider_cfg["model"],
            max_tokens=220,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.choices[0].message.content.strip()
    except Exception:
        logger.exception("AI recap generation failed")
        return None


def _build_fallback_summary(
    productive_hours: float,
    procrastination_hours: float,
    meetings_count: int,
    streak_days: int,
    busiest_day: str,
) -> str:
    """A warm, templated recap for users without a BYOK AI key — no raw-stats dump."""
    sentences = []

    if productive_hours > 0:
        streak_bit = f", part of a {streak_days}-day streak" if streak_days >= 2 else ""
        sentences.append(f"You put in {_format_hours(productive_hours)}h of focused, productive work this week{streak_bit}.")
    else:
        sentences.append("No productive hours were logged this week — a quieter week, or maybe just an untracked one.")

    if meetings_count > 0:
        sentences.append(f"You attended {meetings_count} meeting{'s' if meetings_count != 1 else ''}, with {busiest_day}s your busiest day.")
    else:
        sentences.append(f"No meetings this week — {busiest_day} was your busiest day overall.")

    if procrastination_hours > 0:
        sentences.append(f"{_format_hours(procrastination_hours)}h worth of plans slipped by unmarked as missed — worth a look at what's piling up.")
    else:
        sentences.append("Nothing was left undone — everything scheduled got a clear tick or cross.")

    return " ".join(sentences)


def _build_digest_html(
    week_events: List[Event],
    monday: datetime,
    sunday: datetime,
    summary: str,
    productive_hours: float,
    procrastination_hours: float,
    meetings_count: int,
) -> str:
    """Build the HTML weekly digest email body."""
    events_by_day = defaultdict(list)
    total_hours = 0.0
    total_count = 0

    for ev in week_events:
        start = _to_ist(ev.start_time)
        day_idx = start.weekday()
        duration_hours = _duration_h(ev)
        events_by_day[day_idx].append({
            "title": ev.title,
            "start": start,
            "duration_hours": duration_hours,
        })
        total_hours += duration_hours
        total_count += 1

    day_rows = []
    for i in range(7):
        day_name = DAYS[i]
        day_date = monday + timedelta(days=i)
        date_str = day_date.strftime("%d %b")
        day_events = events_by_day.get(i, [])

        if day_events:
            items = "".join(
                f'<tr><td style="padding:5px 0;color:#d4d4d4;font-size:13px">'
                f'<span style="color:#818cf8">·</span> '
                f'{ev["start"].strftime("%I:%M %p")}</td>'
                f'<td style="padding:5px 0;color:#d4d4d4;font-size:13px">{ev["title"]}</td>'
                f'<td style="padding:5px 0;color:#7a7a7a;font-size:12px;text-align:right">'
                f'({ev["duration_hours"]:.1f}h)</td></tr>'
                for ev in day_events
            )
            items = f'<table style="width:100%">{items}</table>'
        else:
            items = '<p style="color:#7a7a7a;font-size:13px;margin:4px 0">(No events)</p>'

        day_rows.append(f"""
            <tr>
                <td style="padding:18px 40px;border-top:1px solid #232323">
                    <h3 style="color:#818cf8;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin:0 0 10px 0">
                        {day_name} · {date_str}
                    </h3>
                    {items}
                </td>
            </tr>
        """)

    total_hours_display = int(total_hours) if total_hours == int(total_hours) else round(total_hours, 1)

    def _stat_card(value: str, label: str, color: str) -> str:
        return f"""
            <td width="33.33%" style="padding:16px 8px;text-align:center">
                <p style="color:{color};font-size:26px;font-weight:800;margin:0;letter-spacing:-0.5px">{value}</p>
                <p style="color:#7a7a7a;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;margin:4px 0 0">{label}</p>
            </td>"""

    stats_row = f"""
    <tr>
        <td style="padding:8px 32px 4px">
            <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                    {_stat_card(f"{_format_hours(productive_hours)}h", "Productive hours", "#4ade80")}
                    {_stat_card(f"{_format_hours(procrastination_hours)}h", "Procrastinated", "#f87171")}
                    {_stat_card(str(meetings_count), "Meetings attended" if meetings_count != 1 else "Meeting attended", "#60a5fa")}
                </tr>
            </table>
        </td>
    </tr>"""

    summary_block = f"""
    <tr>
        <td style="padding:8px 40px 20px">
            <p style="color:#d4d4d4;font-size:14px;line-height:1.65;margin:0">{summary}</p>
        </td>
    </tr>"""

    return f"""\
<html>
<body style="background-color:#0a0a0a;margin:0;padding:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="width:100%;background-color:#111214;border:1px solid #232323;border-radius:16px">
    <tr>
        <td style="padding:36px 40px 20px;text-align:center">
            <h2 style="color:#ffffff;font-size:22px;font-weight:700;margin:0;letter-spacing:-0.3px">Your Week in Review</h2>
            <p style="color:#7a7a7a;font-size:13px;margin:6px 0 0">
                Week of {monday.strftime('%a %d %b')} – {sunday.strftime('%a %d %b')}
            </p>
        </td>
    </tr>
    {stats_row}
    <tr>
        <td style="padding:12px 40px 0">
            <div style="border-top:1px solid #232323"></div>
        </td>
    </tr>
    {summary_block}
    {''.join(day_rows)}
    <tr>
        <td style="padding:24px 40px;border-top:1px solid #232323;text-align:center">
            <p style="color:#7a7a7a;font-size:12px;margin:0">
                Total this week: <span style="color:#ffffff;font-weight:600">{total_count} events</span> · <span style="color:#ffffff;font-weight:600">{total_hours_display}h</span>
            </p>
        </td>
    </tr>
</table>
</body>
</html>"""


async def generate_and_send_weekly_digest_for_user(session: AsyncSession, user: User) -> dict:
    """Build and send one user's weekly digest — AI recap if they have a key, plain stats otherwise.

    Args:
        session: Active AsyncSession.
        user: The User to send the digest to.

    Returns:
        Dict with status and events_count.
    """
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not smtp_user or not smtp_password:
        logger.warning("SMTP not configured; skipping weekly digest for %s.", user.email)
        return {"status": "skipped", "events_count": 0}

    monday, sunday = _get_week_range()

    result = await session.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.user_id == user.id)
        .order_by(Event.start_time.asc())
    )
    all_events = result.scalars().all()
    week_events = [ev for ev in all_events if monday <= _to_ist(ev.start_time) <= sunday]

    metrics = compute_insights(all_events, now=now_ist)

    # The three headline numbers the user actually wants at a glance, instead of
    # a raw per-event list: hours of completed #productive work, hours of missed
    # (crossed-off) plans, and how many contact-having events actually happened.
    now_ist = datetime.now(IST)
    productive_hours = sum(_duration_h(ev) for ev in week_events if _is_productive(ev) and _is_completed(ev))
    procrastination_hours = sum(_duration_h(ev) for ev in week_events if _is_missed(ev))
    meetings_attended = [
        ev for ev in week_events
        if ev.contacts and _to_ist(ev.start_time) <= now_ist and not _is_missed(ev)
    ]
    meetings_count = len(meetings_attended)

    # Week-scoped metrics must describe the *previous* week (the digest's subject),
    # not the just-started current week. compute_insights() returns current-week
    # numbers when given all events, so derive these from week_events directly.
    week_metrics = compute_insights(week_events, now=sunday)
    week_busiest_day = week_metrics["busiest_day"]
    week_peak_hour = week_metrics["peak_hour"]
    week_productivity_score = week_metrics["weekly_productivity_score"]

    # Sum hours per topic (event title, #productive tag stripped) so the AI can call
    # out specific activities by name — e.g. "8 hours studying Kubernetes" — instead of
    # only ever seeing aggregate counts.
    topic_hours: dict[str, dict] = {}
    for ev in week_events:
        title = (ev.title or "Untitled").replace("#productive", "").strip()
        entry = topic_hours.setdefault(title, {"hours": 0.0, "productive": _is_productive(ev)})
        entry["hours"] += _duration_h(ev)
    activity_breakdown = sorted(
        [
            {"title": title, "hours": round(data["hours"], 1), "productive": data["productive"]}
            for title, data in topic_hours.items()
        ],
        key=lambda a: a["hours"],
        reverse=True,
    )

    summary = None
    if user.ai_api_key_encrypted:
        trimmed_metrics = {
            "productive_hours_this_week": round(productive_hours, 1),
            "procrastination_hours_this_week": round(procrastination_hours, 1),
            "meetings_attended_this_week": meetings_count,
            "events_this_week": len(week_events),
            "hours_this_week": round(sum(_duration_h(ev) for ev in week_events), 1),
            "activity_breakdown": activity_breakdown,
            "busiest_day": week_busiest_day,
            "peak_hour": week_peak_hour,
            "weekly_productivity_score": week_productivity_score,
            "avg_weekly_hours_last_8_weeks": metrics["avg_weekly_hours"],
            "productive_streak_days": metrics["productive_streak_days"],
            "all_time_hours": metrics["all_time"]["hours"],
        }
        api_key = decrypt(user.ai_api_key_encrypted)
        summary = await _generate_ai_recap(api_key, trimmed_metrics, user.ai_provider)

    used_ai_summary = summary is not None
    if summary is None:
        summary = _build_fallback_summary(
            productive_hours, procrastination_hours, meetings_count,
            metrics["productive_streak_days"], week_busiest_day,
        )

    html_body = _build_digest_html(
        week_events, monday, sunday, summary,
        productive_hours, procrastination_hours, meetings_count,
    )
    subject = f"Your week in review — {monday.strftime('%a %d %b')}"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = email_from
    msg["To"] = user.email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, user.email, msg.as_string())
        logger.info(
            "Weekly digest sent to %s — %d events%s",
            user.email, len(week_events), " (AI recap)" if used_ai_summary else "",
        )
        return {"status": "sent", "events_count": len(week_events)}
    except Exception:
        logger.exception("Failed to send weekly digest to %s", user.email)
        return {"status": "failed", "events_count": len(week_events)}


async def send_weekly_digests_for_all_users(session_factory) -> dict:
    """Send the weekly digest to every registered user. Used by the scheduler.

    Args:
        session_factory: Async session factory for DB access.
    """
    async with session_factory() as session:
        result = await session.execute(select(User))
        users = result.scalars().all()

    results = []
    for user in users:
        async with session_factory() as session:
            outcome = await generate_and_send_weekly_digest_for_user(session, user)
        results.append({"user": user.email, **outcome})

    failed = [r for r in results if r["status"] == "failed"]
    if failed:
        logger.error(
            "Weekly digest run: %d/%d users failed: %s",
            len(failed), len(results), ", ".join(r["user"] for r in failed),
        )
    else:
        logger.info("Weekly digest run: %d/%d users sent successfully.", len(results), len(results))

    return {"users_processed": len(results), "results": results}
