from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from auth import get_current_user
from database import get_db
from models import ChatMessage, Contact, Event, User
from schemas import AIAction, AIQuery, AIResponse, ChatMessageResponse
from services.ai_providers import get_provider
from services.ai_service import query_calendar
from services.crypto_service import decrypt
from services.email_service import send_event_cancelled_email, send_event_email, send_event_updated_email
from services.event_colors import random_event_color
from services.google_calendar_service import delete_event_on_google, push_event

router = APIRouter(prefix="/api/ai", tags=["ai"])


def send_event_updated_notice(event: Event):
    """Politely notify all contacts that this event's details have changed."""
    for contact in event.contacts:
        send_event_updated_email(
            to_email=contact.email,
            to_name=contact.name,
            title=event.title,
            start_time=event.start_time,
            end_time=event.end_time,
            location=event.location,
            meet_link=event.meet_link,
        )


def send_event_cancelled_notice(contacts, title: str, start_time):
    """Politely notify contacts that this event has been cancelled."""
    for contact in contacts:
        send_event_cancelled_email(
            to_email=contact.email,
            to_name=contact.name,
            title=title,
            start_time=start_time,
        )

# How many prior turns to feed back to the model as conversational memory.
# The full history is still persisted and shown in the UI regardless of this cap.
MEMORY_TURNS = 20


@router.get("/history", response_model=list[ChatMessageResponse])
async def get_chat_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc())
    )
    return result.scalars().all()


@router.delete("/history", status_code=204)
async def clear_chat_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(ChatMessage).where(ChatMessage.user_id == current_user.id))
    for msg in result.scalars().all():
        await db.delete(msg)
    await db.commit()


@router.post("", response_model=AIResponse)
@router.post("/", response_model=AIResponse)
@router.post("/query", response_model=AIResponse)
@router.post("/query/", response_model=AIResponse)
async def ai_query(
    body: AIQuery,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Recent conversation turns give the model memory of what was already discussed —
    # loaded before the new user message is staged, so it isn't autoflushed into its own history.
    history_result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(MEMORY_TURNS)
    )
    history = [
        {"role": msg.role, "content": msg.content}
        for msg in reversed(history_result.scalars().all())
    ]

    db.add(ChatMessage(user_id=current_user.id, role="user", content=body.message, actions=[]))

    api_key = decrypt(current_user.ai_api_key_encrypted) if current_user.ai_api_key_encrypted else ""

    if not api_key:
        answer = f"Add your {get_provider(current_user.ai_provider)['label']} API key in Settings to use the AI assistant."
        db.add(ChatMessage(user_id=current_user.id, role="assistant", content=answer, actions=[]))
        await db.commit()
        return AIResponse(answer=answer, actions=[])

    # Load all events and contacts for context, scoped to this user
    events_result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.user_id == current_user.id)
        .order_by(Event.start_time.desc())
    )
    events = events_result.scalars().all()

    contacts_result = await db.execute(
        select(Contact).where(Contact.user_id == current_user.id).order_by(Contact.name)
    )
    contacts = contacts_result.scalars().all()

    # Call AI with optional tool calling
    result = await query_calendar(body.message, events, contacts, api_key, history, current_user.ai_provider)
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
                        contacts_result = await db.execute(
                            select(Contact).where(Contact.id.in_(uuids), Contact.user_id == current_user.id)
                        )
                        event_contacts = contacts_result.scalars().all()

                new_event = Event(
                    user_id=current_user.id,
                    title=args["title"],
                    start_time=_parse_dt(args["start_time"]),
                    end_time=_parse_dt(args["end_time"]),
                    description=args.get("description"),
                    location=args.get("location"),
                    meet_link=args.get("meet_link"),
                    color=random_event_color(),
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
                            email_subject=args.get("email_subject"),
                            email_body=args.get("email_body"),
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

                await push_event(db, current_user, new_event)

            elif name == "create_backdated_event":
                new_event = Event(
                    user_id=current_user.id,
                    title=args["title"],
                    start_time=_parse_dt(args["start_time"]),
                    end_time=_parse_dt(args["end_time"]),
                    description=args.get("description"),
                    color=random_event_color(),
                    completion_status="completed",
                )
                db.add(new_event)
                await db.flush()

                duration_h = max(0, (new_event.end_time - new_event.start_time).total_seconds() / 3600)
                actions.append(AIAction(
                    action="created",
                    event_id=str(new_event.id),
                    event_title=new_event.title,
                    message=f"Logged '{new_event.title}' ({duration_h:.1f}h) — backdated & completed",
                ))

            elif name == "update_event":
                event_id = args.get("event_id")
                if not event_id:
                    continue
                ev_result = await db.execute(
                    select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
                )
                ev = ev_result.scalar_one_or_none()
                if ev is None:
                    continue

                meaningful_changed = False
                if args.get("title") and args["title"] != ev.title:
                    ev.title = args["title"]
                    meaningful_changed = True
                if args.get("start_time"):
                    new_start = _parse_dt(args["start_time"])
                    if new_start != ev.start_time:
                        ev.start_time = new_start
                        meaningful_changed = True
                if args.get("end_time"):
                    new_end = _parse_dt(args["end_time"])
                    if new_end != ev.end_time:
                        ev.end_time = new_end
                        meaningful_changed = True
                if args.get("description") is not None:
                    ev.description = args["description"]
                if args.get("location") is not None and args["location"] != ev.location:
                    ev.location = args["location"]
                    meaningful_changed = True

                if meaningful_changed and ev.contacts:
                    send_event_updated_notice(ev)

                await push_event(db, current_user, ev)

                actions.append(AIAction(
                    action="updated",
                    event_id=str(ev.id),
                    event_title=ev.title,
                    message=f"Updated '{ev.title}'",
                ))

            elif name == "set_event_completion":
                event_id = args.get("event_id")
                completion_status = args.get("completion_status")
                if not event_id or completion_status not in ("pending", "completed", "missed"):
                    continue
                ev_result = await db.execute(
                    select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
                )
                ev = ev_result.scalar_one_or_none()
                if ev is None:
                    continue

                if completion_status in ("completed", "missed") and ev.start_time > datetime.now(ev.start_time.tzinfo):
                    actions.append(AIAction(
                        action="set_event_completion",
                        event_id=str(ev.id),
                        event_title=ev.title,
                        message=f"Can't mark '{ev.title}' — it hasn't started yet",
                    ))
                    continue

                ev.completion_status = completion_status
                actions.append(AIAction(
                    action="set_event_completion",
                    event_id=str(ev.id),
                    event_title=ev.title,
                    message=f"Marked '{ev.title}' as {completion_status}",
                ))

            elif name == "delete_event":
                event_id = args.get("event_id")
                if not event_id:
                    continue
                ev_result = await db.execute(
                    select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
                )
                ev = ev_result.scalar_one_or_none()
                if ev is None:
                    continue

                title, start_time, contacts = ev.title, ev.start_time, list(ev.contacts)
                google_event_id, google_calendar_id = ev.google_event_id, ev.google_calendar_id
                await db.delete(ev)

                if contacts:
                    send_event_cancelled_notice(contacts, title, start_time)

                await delete_event_on_google(db, current_user, google_event_id, google_calendar_id)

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

    # If AI produced no text but did perform actions, generate a summary
    if not answer and actions:
        answer = " · ".join(a.message for a in actions if a.message)

    db.add(ChatMessage(
        user_id=current_user.id,
        role="assistant",
        content=answer,
        actions=[a.model_dump() for a in actions],
    ))
    await db.commit()

    return AIResponse(answer=answer, actions=actions)


def _parse_dt(value: str) -> datetime:
    """Parse an ISO 8601 datetime string, handling +05:30 offset."""
    import re
    # Replace +05:30 offset if present so fromisoformat handles it
    value = value.strip()
    # Python 3.11+ handles offsets natively; for 3.10 compatibility:
    value = re.sub(r"Z$", "+00:00", value)
    return datetime.fromisoformat(value)
