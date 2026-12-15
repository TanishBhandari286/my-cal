import asyncio
from datetime import datetime
from uuid import UUID

import pytz
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models import Contact, Event
from services import assistant_service as svc
from services.email_templates import display_name
from services.email_service import email_configured, send_invite_email

router = APIRouter(prefix="/api/assistant", tags=["assistant"])
IST = pytz.timezone("Asia/Kolkata")


class ChatMessage(BaseModel):
    role: str
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)


class InviteRequest(BaseModel):
    contact_id: UUID | None = None  # a saved contact, or leave out and give contact_email
    contact_name: str = Field(default="", max_length=80)
    contact_email: EmailStr | None = None
    topic: str = Field(min_length=1, max_length=120)
    start: str  # YYYY-MM-DDTHH:MM, IST
    end: str
    subject: str = Field(min_length=1, max_length=150)
    body: str = Field(min_length=1, max_length=2500)


@router.get("/status")
async def status():
    from services import llm

    return {"configured": llm.is_configured(), "meet_link": svc.meet_link()}


@router.post("/chat")
async def chat(body: ChatRequest, db: AsyncSession = Depends(get_db), username: str = Depends(get_current_user)):
    try:
        return await svc.chat(db, [m.model_dump() for m in body.messages], username)
    except svc.AssistantError as e:
        raise HTTPException(status_code=e.status, detail=e.message)


@router.post("/invites", status_code=201)
async def send_invite(body: InviteRequest, db: AsyncSession = Depends(get_db), username: str = Depends(get_current_user)):
    """Send the reviewed invitation and put it on the calendar. Only called after the user presses Send."""
    if not email_configured():
        raise HTTPException(status_code=503, detail="Email isn't configured yet, so the invite can't be sent.")
    contact = None
    if body.contact_id:
        contact = (await db.execute(select(Contact).where(Contact.id == body.contact_id))).scalar_one_or_none()
        if not contact:
            raise HTTPException(status_code=404, detail="That contact no longer exists.")
    elif body.contact_email:
        email = str(body.contact_email).lower()
        contact = (await db.execute(select(Contact).where(func.lower(Contact.email) == email))).scalar_one_or_none()
        if not contact:
            # an address typed straight into the chat: keep it as a contact for next time
            contact = Contact(name=body.contact_name.strip() or email.split("@")[0].capitalize(), email=email)
            db.add(contact)
            await db.flush()
    else:
        raise HTTPException(status_code=422, detail="Who should the invite go to?")

    start, end = svc._parse_start(body.start), svc._parse_start(body.end)
    if start is None or end is None or end <= start:
        raise HTTPException(status_code=422, detail="The meeting time isn't valid.")

    sender = display_name(username)
    sent = await asyncio.to_thread(send_invite_email, contact.email, body.subject, body.body, body.topic, start, end, sender)
    if not sent:
        raise HTTPException(status_code=502, detail="The email couldn't be sent. Nothing was added to your calendar.")

    event = Event(
        title=f"{body.topic} with {svc._first_name(contact.name)}",
        description=body.topic,
        start_time=start,
        end_time=end,
        meet_link=svc.meet_link(),
        color="#4a9eff",
        contacts=[contact],
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return {"event_id": str(event.id), "sent_to": contact.email}
