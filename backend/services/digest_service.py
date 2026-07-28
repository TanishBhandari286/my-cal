"""Weekly digest email service — AI-written recap (BYOK) with a plain-stats fallback."""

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

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _get_week_range():
    """Get Monday 00:00 to Sunday 23:59 of the current week in IST."""
    now = datetime.now(IST)
    monday = now - timedelta(days=now.weekday())
    monday = monday.replace(hour=0, minute=0, second=0, microsecond=0)
    sunday = monday + timedelta(days=6, hours=23, minutes=59, seconds=59)
    return monday, sunday


def _to_ist(dt):
    return dt.astimezone(IST) if dt.tzinfo else IST.localize(dt)


def _duration_h(ev: Event) -> float:
    return max((ev.end_time - ev.start_time).total_seconds() / 3600, 0)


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
            "`activity_breakdown` lists this week's events by title with hours spent and whether they "
            "were marked productive — use it to call out SPECIFIC topics by name where it's genuinely "
            "notable (highest hours, a clear focus area, or a streak), e.g. 'Great work studying "
            "Kubernetes for 8 hours this week.' Only name topics that are actually in the data — never "
            "invent or guess at ones that aren't listed. If nothing stands out, it's fine to speak more "
            "generally instead of forcing a callout.\n\n"
            f"Metrics: {metrics}"
        )
        response = await client.chat.completions.create(
            model=provider_cfg["model"],
            max_tokens=220,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print(f"[DIGEST] AI recap generation failed: {e}")
        return None


def _build_digest_html(week_events: List[Event], monday: datetime, sunday: datetime, ai_summary: Optional[str]) -> str:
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

    ai_block = ""
    if ai_summary:
        ai_block = f"""
    <tr>
        <td style="padding:0 40px 20px">
            <p style="color:#d4d4d4;font-size:14px;line-height:1.65;margin:0">{ai_summary}</p>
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
    {ai_block}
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
        print("[DIGEST] SMTP not configured; skipping.")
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

    ai_summary = None
    if user.ai_api_key_encrypted:
        metrics = compute_insights(all_events)

        # Sum hours per topic (event title, #productive tag stripped) so the AI can call
        # out specific activities by name — e.g. "8 hours studying Kubernetes" — instead of
        # only ever seeing aggregate counts.
        topic_hours: dict[str, dict] = {}
        for ev in week_events:
            title = (ev.title or "Untitled").replace("#productive", "").strip()
            is_productive = "#productive" in (ev.title or "").lower()
            entry = topic_hours.setdefault(title, {"hours": 0.0, "productive": is_productive})
            entry["hours"] += _duration_h(ev)
        activity_breakdown = sorted(
            [
                {"title": title, "hours": round(data["hours"], 1), "productive": data["productive"]}
                for title, data in topic_hours.items()
            ],
            key=lambda a: a["hours"],
            reverse=True,
        )

        trimmed_metrics = {
            "events_this_week": len(week_events),
            "hours_this_week": round(sum(_duration_h(ev) for ev in week_events), 1),
            "activity_breakdown": activity_breakdown,
            "busiest_day": metrics["busiest_day"],
            "peak_hour": metrics["peak_hour"],
            "weekly_productivity_score": metrics["weekly_productivity_score"],
            "avg_weekly_hours_last_8_weeks": metrics["avg_weekly_hours"],
            "productive_events_this_week": metrics["productive_this_week"],
            "all_time_hours": metrics["all_time"]["hours"],
        }
        api_key = decrypt(user.ai_api_key_encrypted)
        ai_summary = await _generate_ai_recap(api_key, trimmed_metrics, user.ai_provider)

    html_body = _build_digest_html(week_events, monday, sunday, ai_summary)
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
        print(f"[DIGEST] Weekly digest sent to {user.email} — {len(week_events)} events"
              f"{' (AI recap)' if ai_summary else ''}")
        return {"status": "sent", "events_count": len(week_events)}
    except Exception as e:
        print(f"[DIGEST] Failed to send to {user.email}: {e}")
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

    return {"users_processed": len(results), "results": results}
