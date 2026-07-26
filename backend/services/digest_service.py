"""Weekly digest email service."""

import os
import smtplib
from collections import defaultdict
from datetime import datetime, timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List

import pytz
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload

from models import Event

IST = pytz.timezone("Asia/Kolkata")

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _get_week_range():
    """Get Monday 00:00 to Sunday 23:59 of the current week in IST."""
    now = datetime.now(IST)
    monday = now - timedelta(days=now.weekday())
    monday = monday.replace(hour=0, minute=0, second=0, microsecond=0)
    sunday = monday + timedelta(days=6, hours=23, minutes=59, seconds=59)
    return monday, sunday


def _build_digest_html(events: List[Event]) -> str:
    """Build the HTML weekly digest email body.

    Args:
        events: List of Event ORM objects for the current week.

    Returns:
        HTML string.
    """
    monday, sunday = _get_week_range()

    events_by_day = defaultdict(list)
    total_hours = 0.0
    total_count = 0

    for ev in events:
        start = ev.start_time.astimezone(IST) if ev.start_time.tzinfo else IST.localize(ev.start_time)
        day_idx = start.weekday()
        duration_hours = (ev.end_time - ev.start_time).total_seconds() / 3600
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
                f'<tr><td style="padding:4px 0;color:#cdd6f4;font-size:13px">'
                f'<span style="color:#e0af68">·</span> '
                f'{ev["start"].strftime("%I:%M %p")}</td>'
                f'<td style="padding:4px 0;color:#cdd6f4;font-size:13px">{ev["title"]}</td>'
                f'<td style="padding:4px 0;color:#a9b1d6;font-size:12px;text-align:right">'
                f'({ev["duration_hours"]:.1f}h)</td></tr>'
                for ev in day_events
            )
            items = f'<table style="width:100%">{items}</table>'
        else:
            items = '<p style="color:#a9b1d6;font-size:13px;margin:4px 0">(No events)</p>'

        day_rows.append(f"""
            <tr>
                <td style="padding:16px 24px;border-top:1px solid #2a2d5a">
                    <h3 style="color:#e0af68;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin:0 0 8px 0">
                        {day_name} · {date_str}
                    </h3>
                    {items}
                </td>
            </tr>
        """)

    total_hours_display = int(total_hours) if total_hours == int(total_hours) else round(total_hours, 1)

    return f"""\
<html>
<body style="background-color:#1a1b2e;margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background-color:#16213e;border:1px solid #2a2d5a;border-radius:12px">
    <tr>
        <td style="padding:24px 24px 16px;text-align:center">
            <h2 style="color:#7aa2f7;font-size:20px;font-weight:700;margin:0">Your Week Ahead</h2>
            <p style="color:#a9b1d6;font-size:13px;margin:4px 0 0">
                Week of {monday.strftime('%a %d %b')} – {sunday.strftime('%a %d %b')}
            </p>
        </td>
    </tr>
    {''.join(day_rows)}
    <tr>
        <td style="padding:20px 24px;border-top:1px solid #2a2d5a;text-align:center">
            <p style="color:#a9b1d6;font-size:12px;margin:0">
                Total this week: <span style="color:#cdd6f4;font-weight:600">{total_count} events</span> · <span style="color:#cdd6f4;font-weight:600">{total_hours_display}h</span>
            </p>
        </td>
    </tr>
</table>
</body>
</html>"""


async def generate_and_send_weekly_digest(session_factory) -> dict:
    """Fetch this week's events, build the digest, and send via SMTP.

    Args:
        session_factory: Async session factory for DB access.

    Returns:
        Dict with status and events_count.
    """
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)
    digest_email = os.getenv("DIGEST_EMAIL", os.getenv("EMAIL_FROM", ""))

    if not digest_email or not smtp_user:
        print("[DIGEST] SMTP or DIGEST_EMAIL not configured; skipping.")
        return {"status": "skipped", "events_count": 0}

    monday, sunday = _get_week_range()
    # Make timezone-aware
    monday = monday.astimezone(IST) if not monday.tzinfo else monday
    sunday = sunday.astimezone(IST) if not sunday.tzinfo else sunday

    async with session_factory() as session:
        result = await session.execute(
            select(Event)
            .options(selectinload(Event.contacts))
            .where(and_(Event.start_time >= monday, Event.end_time <= sunday))
            .order_by(Event.start_time.asc())
        )
        events = result.scalars().all()

    html_body = _build_digest_html(events)

    subject = f"Your week ahead — {monday.strftime('%a %d %b')}"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = email_from
    msg["To"] = digest_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
        smtp_port = int(os.getenv("SMTP_PORT", "587"))
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, digest_email, msg.as_string())
        print(f"[DIGEST] Weekly digest sent to {digest_email} — {len(events)} events")
        return {"status": "sent", "events_count": len(events)}
    except Exception as e:
        print(f"[DIGEST] Failed to send: {e}")
        return {"status": "failed", "events_count": len(events)}
