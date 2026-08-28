from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from auth import get_current_user
from database import get_db
from models import Contact, Event, User
from schemas import (
    EventCompletionUpdate,
    EventCreate,
    EventReschedule,
    EventResponse,
    EventUpdate,
    ParseNaturalRequest,
    ParseNaturalResponse,
    ParsedEventData,
)
from services.crypto_service import decrypt
from services.email_service import (
    resolve_banner_url,
    send_event_cancelled_email,
    send_event_email,
    send_event_updated_email,
)
from services.google_calendar_service import delete_event_on_google, push_event
from services.ical_service import generate_ical
from services.nlp_service import parse_event_text

router = APIRouter(prefix="/api/events", tags=["events"])

# Fields that actually matter to an invitee — changing one of these (but not e.g.
# description) is what triggers an "updated" notice email.
MEANINGFUL_FIELDS = {"title", "start_time", "end_time", "location", "meet_link"}


def _notify_contacts(event: Event, owner: User, contacts=None):
    """Send invitation emails to the given contacts (defaults to all of the event's)."""
    banner_url = resolve_banner_url(owner)
    for contact in (event.contacts if contacts is None else contacts):
        send_event_email(
            to_email=contact.email,
            to_name=contact.name,
            title=event.title,
            start_time=event.start_time,
            end_time=event.end_time,
            description=event.description,
            meet_link=event.meet_link,
            banner_url=banner_url,
        )


def _notify_contacts_updated(event: Event, owner: User, contacts=None):
    """Politely notify the given contacts (defaults to all of the event's) that details changed."""
    banner_url = resolve_banner_url(owner)
    for contact in (event.contacts if contacts is None else contacts):
        send_event_updated_email(
            to_email=contact.email,
            to_name=contact.name,
            title=event.title,
            start_time=event.start_time,
            end_time=event.end_time,
            location=event.location,
            meet_link=event.meet_link,
            banner_url=banner_url,
        )


def _notify_contacts_cancelled(contacts, title: str, start_time, owner: User):
    """Politely notify contacts that this event has been cancelled."""
    banner_url = resolve_banner_url(owner)
    for contact in contacts:
        send_event_cancelled_email(
            to_email=contact.email,
            to_name=contact.name,
            title=title,
            start_time=start_time,
            banner_url=banner_url,
        )


@router.post("/", response_model=EventResponse, status_code=201)
async def create_event(
    body: EventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    contacts = []
    if body.contact_ids:
        unique_ids = list(dict.fromkeys(body.contact_ids))
        result = await db.execute(
            select(Contact).where(Contact.id.in_(unique_ids), Contact.user_id == current_user.id)
        )
        contacts = result.scalars().all()
        if len(contacts) != len(unique_ids):
            raise HTTPException(status_code=400, detail="One or more contact_ids not found")

    event = Event(
        user_id=current_user.id,
        title=body.title,
        description=body.description,
        start_time=body.start_time,
        end_time=body.end_time,
        location=body.location,
        meet_link=body.meet_link,
        color=body.color,
        contacts=contacts,
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)

    # Push first — for a meeting with no manually-set meet_link, this is what
    # generates a real Google Meet link, so the invite below can include it.
    await push_event(db, current_user, event)
    # push_event's internal commit triggers the onupdate=func.now() on updated_at,
    # which SQLAlchemy then marks as needing a fresh read — refresh it now, inside
    # the request's async context, so response serialization doesn't try (and fail)
    # to lazy-load it after the fact.
    await db.refresh(event)

    if contacts:
        _notify_contacts(event, current_user)

    return event


@router.get("/", response_model=list[EventResponse])
async def list_events(
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = (
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.user_id == current_user.id)
        .order_by(Event.start_time.desc())
    )

    # Overlap test, not containment — an event that starts inside the range but
    # ends after it (crosses midnight, or sits right at the edge of a week/month
    # view) should still show up, not disappear entirely.
    if start_date:
        stmt = stmt.where(Event.end_time >= start_date)
    if end_date:
        stmt = stmt.where(Event.start_time <= end_date)
    if search:
        stmt = stmt.where(
            (Event.title.ilike(f"%{search}%")) | (Event.description.ilike(f"%{search}%"))
        )

    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: UUID,
    body: EventUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    old_contacts = list(event.contacts)
    old_contact_ids = {c.id for c in old_contacts}

    meaningful_changed = False
    update_data = body.model_dump(exclude_unset=True)
    contact_ids = update_data.pop("contact_ids", None)

    for field in MEANINGFUL_FIELDS:
        if field in update_data and update_data[field] != getattr(event, field):
            meaningful_changed = True

    for key, value in update_data.items():
        setattr(event, key, value)

    if event.end_time <= event.start_time:
        raise HTTPException(status_code=400, detail="end_time must be after start_time")

    new_contacts = old_contacts
    if contact_ids is not None:
        contacts_result = await db.execute(
            select(Contact).where(Contact.id.in_(contact_ids), Contact.user_id == current_user.id)
        )
        new_contacts = contacts_result.scalars().all()
        event.contacts = new_contacts

    await db.commit()
    await db.refresh(event)

    new_contact_ids = {c.id for c in new_contacts}
    added_contacts = [c for c in new_contacts if c.id not in old_contact_ids]
    removed_contacts = [c for c in old_contacts if c.id not in new_contact_ids]
    kept_contacts = [c for c in new_contacts if c.id in old_contact_ids]

    # Push first — if contacts were just added to a previously-solo event, this is
    # what generates a real Google Meet link, so the invite below can include it.
    await push_event(db, current_user, event)
    await db.refresh(event)  # see create_event for why this is needed after push_event

    # Newly added contacts get a real invite (they never saw the original one),
    # removed contacts get a cancellation notice, and only contacts who were
    # already on the event get an "updated" email for a meaningful-field change.
    if added_contacts:
        _notify_contacts(event, current_user, added_contacts)
    if removed_contacts:
        _notify_contacts_cancelled(removed_contacts, event.title, event.start_time, current_user)
    if meaningful_changed and kept_contacts:
        _notify_contacts_updated(event, current_user, kept_contacts)

    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    contacts, title, start_time = list(event.contacts), event.title, event.start_time
    google_event_id, google_calendar_id = event.google_event_id, event.google_calendar_id
    await db.delete(event)
    await db.commit()

    if contacts:
        _notify_contacts_cancelled(contacts, title, start_time, current_user)

    await delete_event_on_google(db, current_user, google_event_id, google_calendar_id)


@router.patch("/{event_id}/reschedule", response_model=EventResponse)
async def reschedule_event(
    event_id: UUID,
    body: EventReschedule,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    event.start_time = body.start_time
    event.end_time = body.end_time
    await db.commit()
    await db.refresh(event)

    if event.contacts:
        _notify_contacts_updated(event, current_user)

    await push_event(db, current_user, event)
    await db.refresh(event)  # see create_event for why this is needed after push_event

    return event


@router.patch("/{event_id}/complete", response_model=EventResponse)
async def set_event_completion(
    event_id: UUID,
    body: EventCompletionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Tick (completed) or cross (missed) an event from the Upcoming Events panel."""
    if body.completion_status not in ("pending", "completed", "missed"):
        raise HTTPException(status_code=400, detail="Invalid completion_status")

    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if body.completion_status in ("completed", "missed") and event.start_time > datetime.now(event.start_time.tzinfo):
        raise HTTPException(status_code=400, detail="Can't mark an event that hasn't started yet")

    event.completion_status = body.completion_status
    await db.commit()
    await db.refresh(event)
    return event


@router.get("/export/ical")
async def export_ical(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export all events as an iCalendar file."""
    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.user_id == current_user.id)
        .order_by(Event.start_time.asc())
    )
    events = result.scalars().all()
    ics_content = generate_ical(events)

    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=calendar.ics"},
    )


@router.post("/parse-natural", response_model=ParseNaturalResponse)
async def parse_natural(
    body: ParseNaturalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Parse natural language text into structured event data."""
    api_key = decrypt(current_user.ai_api_key_encrypted) if current_user.ai_api_key_encrypted else ""
    parsed = await parse_event_text(body.text, api_key, current_user.ai_provider)

    result = ParseNaturalResponse(parsed_event=parsed)

    if parsed.mentioned_names:
        contacts_result = await db.execute(select(Contact).where(Contact.user_id == current_user.id))
        all_contacts = contacts_result.scalars().all()

        for name in parsed.mentioned_names:
            found = [c for c in all_contacts if name.lower() in c.name.lower()]
            if found:
                result.contact_ids.append(found[0].id)
            else:
                result.unresolved_names.append(name)

    return result
