from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from models import Contact, Event
from schemas import AIAction, AIQuery, AIResponse
from services.ai_service import query_calendar
from services.email_service import send_event_email

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("", response_model=AIResponse)
@router.post("/", response_model=AIResponse)
@router.post("/query", response_model=AIResponse)
@router.post("/query/", response_model=AIResponse)
async def ai_query(body: AIQuery, db: AsyncSession = Depends(get_db)):
    # Load all events and contacts for context
    events_result = await db.execute(
        select(Event).options(selectinload(Event.contacts)).order_by(Event.start_time.desc())
    )
    events = events_result.scalars().all()

    contacts_result = await db.execute(select(Contact).order_by(Contact.name))
    contacts = contacts_result.scalars().all()

    # Call AI with optional tool calling
    result = await query_calendar(body.message, events, contacts)
    answer = result["answer"]
    tool_calls = result.get("tool_calls", [])

    actions: list[AIAction] = []

    # Execute each tool call against the database
    for tc in tool_calls:
        name = tc["name"]
        args = tc["args"]

        try:
            if name == "create_event":
                # Resolve contacts if provided
                event_contacts = []
                contact_ids = args.get("contact_ids", [])
                if contact_ids:
                    try:
                        from uuid import UUID as _UUID
                        uuids = [_UUID(cid) for cid in contact_ids]
                    except (ValueError, TypeError):
                        uuids = []
                    if uuids:
                        contacts_result = await db.execute(select(Contact).where(Contact.id.in_(uuids)))
                        event_contacts = contacts_result.scalars().all()

                new_event = Event(
                    title=args["title"],
                    start_time=_parse_dt(args["start_time"]),
                    end_time=_parse_dt(args["end_time"]),
                    description=args.get("description"),
                    location=args.get("location"),
                    meet_link=args.get("meet_link"),
                    color=args.get("color", "#6366f1"),
                    contacts=event_contacts,
                )
                db.add(new_event)
                await db.flush()  # get the id

                # Send email notifications to contacts
                if event_contacts:
                    for contact in event_contacts:
                        send_event_email(
                            to_email=contact.email,
                            to_name=contact.name,
                            title=new_event.title,
                            start_time=new_event.start_time,
                            end_time=new_event.end_time,
                            description=new_event.description,
                            meet_link=new_event.meet_link,
                        )
                    actions.append(AIAction(
                        action="created",
                        event_id=str(new_event.id),
                        event_title=new_event.title,
                        message=f"Created '{new_event.title}' and invited {', '.join(c.name for c in event_contacts)}",
                    ))
                else:
                    actions.append(AIAction(
                        action="created",
                        event_id=str(new_event.id),
                        event_title=new_event.title,
                        message=f"Created '{new_event.title}'",
                    ))

            elif name == "update_event":
                event_id = args.get("event_id")
                if not event_id:
                    continue
                ev_result = await db.execute(select(Event).where(Event.id == event_id))
                ev = ev_result.scalar_one_or_none()
                if ev is None:
                    continue

                if args.get("title"):
                    ev.title = args["title"]
                if args.get("start_time"):
                    ev.start_time = _parse_dt(args["start_time"])
                if args.get("end_time"):
                    ev.end_time = _parse_dt(args["end_time"])
                if args.get("description") is not None:
                    ev.description = args["description"]
                if args.get("location") is not None:
                    ev.location = args["location"]

                actions.append(AIAction(
                    action="updated",
                    event_id=str(ev.id),
                    event_title=ev.title,
                    message=f"Updated '{ev.title}'",
                ))

            elif name == "delete_event":
                event_id = args.get("event_id")
                if not event_id:
                    continue
                ev_result = await db.execute(select(Event).where(Event.id == event_id))
                ev = ev_result.scalar_one_or_none()
                if ev is None:
                    continue

                title = ev.title
                await db.delete(ev)
                actions.append(AIAction(
                    action="deleted",
                    event_id=event_id,
                    event_title=title,
                    message=f"Deleted '{title}'",
                ))

        except Exception as exc:
            # Don't fail the whole request if one tool call errors
            actions.append(AIAction(
                action=name,
                message=f"Failed: {str(exc)}",
            ))

    if actions:
        await db.commit()

    # If AI produced no text but did perform actions, generate a summary
    if not answer and actions:
        answer = " · ".join(a.message for a in actions if a.message)

    return AIResponse(answer=answer, actions=actions)


def _parse_dt(value: str) -> datetime:
    """Parse an ISO 8601 datetime string, handling +05:30 offset."""
    import re
    # Replace +05:30 offset if present so fromisoformat handles it
    value = value.strip()
    # Python 3.11+ handles offsets natively; for 3.10 compatibility:
    value = re.sub(r"Z$", "+00:00", value)
    return datetime.fromisoformat(value)
