"""Scheduled jobs: pre-meeting reminders and post-meeting thank-you notes."""

import logging
from datetime import datetime, timedelta

import pytz
from sqlalchemy import select

from models import Event, User
from services.email_service import resolve_banner_url, send_meeting_reminder_email, send_thank_you_email

IST = pytz.timezone("Asia/Kolkata")

logger = logging.getLogger(__name__)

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

        # A reminder is for the calendar owner first and foremost — solo events with
        # no invited contacts previously got no reminder at all, which defeats the
        # point of a *personal* calendar reminder.
        user_ids = {event.user_id for event in events if event.user_id}
        owners_by_id: dict = {}
        if user_ids:
            owners_result = await session.execute(select(User).where(User.id.in_(user_ids)))
            owners_by_id = {u.id: u for u in owners_result.scalars().all()}

        sent = 0
        failed = 0
        for event in events:
            all_ok = True

            owner = owners_by_id.get(event.user_id)
            banner_url = resolve_banner_url(owner)

            if owner:
                ok = send_meeting_reminder_email(
                    to_email=owner.email,
                    to_name=owner.name or "there",
                    title=event.title,
                    start_time=event.start_time,
                    meet_link=event.meet_link,
                    location=event.location,
                    banner_url=banner_url,
                )
                if ok:
                    sent += 1
                else:
                    failed += 1
                    all_ok = False

            for contact in event.contacts:
                ok = send_meeting_reminder_email(
                    to_email=contact.email,
                    to_name=contact.name,
                    title=event.title,
                    start_time=event.start_time,
                    meet_link=event.meet_link,
                    location=event.location,
                    banner_url=banner_url,
                )
                if ok:
                    sent += 1
                else:
                    failed += 1
                    all_ok = False

            if all_ok:
                event.pre_meeting_reminder_sent = True
            else:
                logger.warning(
                    "Reminder send failed for event '%s' (%s) — will retry next tick.",
                    event.title, event.id,
                )

        await session.commit()

    if failed:
        logger.error("%d meeting reminder(s) failed to send this tick.", failed)

    return {"events_processed": len(events), "reminders_sent": sent, "reminders_failed": failed}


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

        user_ids = {event.user_id for event in events if event.user_id}
        owners_by_id: dict = {}
        if user_ids:
            owners_result = await session.execute(select(User).where(User.id.in_(user_ids)))
            owners_by_id = {u.id: u for u in owners_result.scalars().all()}

        sent = 0
        failed = 0
        for event in events:
            if event.end_time > max_age:
                all_ok = True
                banner_url = resolve_banner_url(owners_by_id.get(event.user_id))
                for contact in event.contacts:
                    ok = send_thank_you_email(
                        to_email=contact.email,
                        to_name=contact.name,
                        title=event.title,
                        banner_url=banner_url,
                    )
                    if ok:
                        sent += 1
                    else:
                        failed += 1
                        all_ok = False

                if all_ok:
                    event.thank_you_sent = True
                else:
                    logger.warning(
                        "Thank-you send failed for event '%s' (%s) — will retry next tick.",
                        event.title, event.id,
                    )
            else:
                # Too old to bother sending — mark done so it doesn't linger in the query forever.
                event.thank_you_sent = True

        await session.commit()

    if failed:
        logger.error("%d thank-you email(s) failed to send this tick.", failed)

    return {"events_processed": len(events), "thank_yous_sent": sent, "thank_yous_failed": failed}
