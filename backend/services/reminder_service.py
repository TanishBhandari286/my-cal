"""Scheduled jobs: pre-meeting reminders and post-meeting thank-you notes."""

from datetime import datetime, timedelta

import pytz
from sqlalchemy import select

from models import Event
from services.email_service import send_meeting_reminder_email, send_thank_you_email

IST = pytz.timezone("Asia/Kolkata")

REMINDER_WINDOW_MINUTES = 10
# If the app was down and misses the window, don't send an awkward late thank-you —
# only follow up for meetings that ended reasonably recently.
THANK_YOU_MAX_AGE_HOURS = 2


async def send_pending_reminders(session_factory) -> dict:
    """Email contacts for any event starting within the next 10 minutes, once each."""
    now = datetime.now(IST)
    window_end = now + timedelta(minutes=REMINDER_WINDOW_MINUTES)

    async with session_factory() as session:
        result = await session.execute(
            select(Event).where(
                Event.pre_meeting_reminder_sent.is_(False),
                Event.start_time > now,
                Event.start_time <= window_end,
            )
        )
        events = result.scalars().all()

        sent = 0
        for event in events:
            for contact in event.contacts:
                send_meeting_reminder_email(
                    to_email=contact.email,
                    to_name=contact.name,
                    title=event.title,
                    start_time=event.start_time,
                    meet_link=event.meet_link,
                    location=event.location,
                )
                sent += 1
            event.pre_meeting_reminder_sent = True

        await session.commit()

    return {"events_processed": len(events), "reminders_sent": sent}


async def send_pending_thank_yous(session_factory) -> dict:
    """Email contacts a thank-you note shortly after their meeting ends, once each."""
    now = datetime.now(IST)
    max_age = now - timedelta(hours=THANK_YOU_MAX_AGE_HOURS)

    async with session_factory() as session:
        result = await session.execute(
            select(Event).where(
                Event.thank_you_sent.is_(False),
                Event.end_time <= now,
            )
        )
        events = result.scalars().all()

        sent = 0
        for event in events:
            if event.end_time > max_age:
                for contact in event.contacts:
                    send_thank_you_email(
                        to_email=contact.email,
                        to_name=contact.name,
                        title=event.title,
                    )
                    sent += 1
            event.thank_you_sent = True

        await session.commit()

    return {"events_processed": len(events), "thank_yous_sent": sent}
