from datetime import datetime
from uuid import UUID
from dateutil.rrule import rrulestr

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from models import Contact, Event
from schemas import (
    EventCreate,
    EventReschedule,
    EventResponse,
    EventUpdate,
    ParseNaturalRequest,
    ParseNaturalResponse,
    ParsedEventData,
)
from services.email_service import send_event_email
from services.ical_service import generate_ical
from services.nlp_service import parse_event_text

router = APIRouter(prefix="/api/events", tags=["events"])


def _notify_contacts(event: Event):
    """Send invitation emails to all contacts associated with an event.

    Sync on purpose: SMTP is blocking, so this is queued with BackgroundTasks,
    which runs it in a worker thread after the response is sent.
    """
    for contact in event.contacts:
        send_event_email(
            to_email=contact.email,
            to_name=contact.name,
            title=event.title,
            start_time=event.start_time,
            end_time=event.end_time,
            description=event.description,
            meet_link=event.meet_link,
        )


@router.post("", response_model=EventResponse, status_code=201)
async def create_event(body: EventCreate, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    contacts = []
    if body.contact_ids:
        result = await db.execute(select(Contact).where(Contact.id.in_(body.contact_ids)))
        contacts = result.scalars().all()
        if len(contacts) != len(body.contact_ids):
            raise HTTPException(status_code=400, detail="One or more contact_ids not found")

    event = Event(
        title=body.title,
        description=body.description,
        start_time=body.start_time,
        end_time=body.end_time,
        location=body.location,
        meet_link=body.meet_link,
        color=body.color,
        recurrence_rule=body.recurrence_rule,
        recurrence_end=body.recurrence_end,
        contacts=contacts,
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)

    if contacts:
        background_tasks.add_task(_notify_contacts, event)

    return event


@router.get("", response_model=list[EventResponse])
async def list_events(
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Event).options(selectinload(Event.contacts)).order_by(Event.start_time.desc())

    if start_date:
        stmt = stmt.where(Event.start_time >= start_date)
    if end_date:
        stmt = stmt.where(Event.end_time <= end_date)
    if search:
        stmt = stmt.where(
            (Event.title.ilike(f"%{search}%")) | (Event.description.ilike(f"%{search}%"))
        )

    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(event_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).where(Event.id == event_id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(event_id: UUID, body: EventUpdate, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).where(Event.id == event_id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    time_changed = False
    update_data = body.model_dump(exclude_unset=True)
    contact_ids = update_data.pop("contact_ids", None)

    if "start_time" in update_data:
        if update_data["start_time"] != event.start_time:
            time_changed = True
    if "end_time" in update_data:
        if update_data["end_time"] != event.end_time:
            time_changed = True

    for key, value in update_data.items():
        setattr(event, key, value)

    if contact_ids is not None:
        contacts_result = await db.execute(select(Contact).where(Contact.id.in_(contact_ids)))
        event.contacts = contacts_result.scalars().all()

    await db.commit()
    await db.refresh(event)

    if time_changed and event.contacts:
        background_tasks.add_task(_notify_contacts, event)

    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(event_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    await db.delete(event)
    await db.commit()


@router.patch("/{event_id}/reschedule", response_model=EventResponse)
async def reschedule_event(event_id: UUID, body: EventReschedule, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).where(Event.id == event_id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    event.start_time = body.start_time
    event.end_time = body.end_time
    await db.commit()
    await db.refresh(event)

    if event.contacts:
        background_tasks.add_task(_notify_contacts, event)

    return event


@router.get("/{event_id}/expand", response_model=list[EventResponse])
async def expand_event(
    event_id: UUID,
    from_date: datetime = Query(..., alias="from_date"),
    to_date: datetime = Query(..., alias="to_date"),
    db: AsyncSession = Depends(get_db),
):
    """Expand a recurring event into individual instances in a date range."""
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).where(Event.id == event_id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if not event.recurrence_rule:
        raise HTTPException(status_code=400, detail="Event is not recurring")

    duration = event.end_time - event.start_time

    try:
        rule = rrulestr(event.recurrence_rule, dtstart=event.start_time)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid recurrence rule")

    end_bound = to_date.replace(tzinfo=None)
    if event.recurrence_end and event.recurrence_end.replace(tzinfo=None) < end_bound:
        end_bound = event.recurrence_end.replace(tzinfo=None)

    instances = []
    for dt in rule.between(from_date.replace(tzinfo=None), end_bound, inc=True):
        dt = dt.replace(tzinfo=event.start_time.tzinfo) if event.start_time.tzinfo else dt
        virtual = EventResponse(
            id=event.id,
            title=event.title,
            description=event.description,
            start_time=dt,
            end_time=dt + duration,
            location=event.location,
            meet_link=event.meet_link,
            color=event.color,
            recurrence_rule=event.recurrence_rule,
            recurrence_end=event.recurrence_end,
            contacts=[{
                "id": c.id,
                "name": c.name,
                "email": c.email,
                "phone": c.phone,
                "created_at": c.created_at,
            } for c in event.contacts],
            created_at=event.created_at,
            updated_at=event.updated_at,
        )
        instances.append(virtual)

    return instances


@router.get("/export/ical")
async def export_ical(db: AsyncSession = Depends(get_db)):
    """Export all events as an iCalendar file."""
    result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).order_by(Event.start_time.asc())
    )
    events = result.scalars().all()
    ics_content = generate_ical(events)

    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=tanish-calendar.ics"},
    )


@router.post("/parse-natural", response_model=ParseNaturalResponse)
async def parse_natural(body: ParseNaturalRequest, db: AsyncSession = Depends(get_db)):
    """Parse natural language text into structured event data."""
    parsed = await parse_event_text(body.text)

    result = ParseNaturalResponse(parsed_event=parsed)

    if parsed.mentioned_names:
        contacts_result = await db.execute(select(Contact))
        all_contacts = contacts_result.scalars().all()

        for name in parsed.mentioned_names:
            found = [c for c in all_contacts if name.lower() in c.name.lower()]
            if found:
                result.contact_ids.append(found[0].id)
            else:
                result.unresolved_names.append(name)

    return result
