from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr


class ContactBase(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None


class ContactCreate(ContactBase):
    pass


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None


class ContactResponse(ContactBase):
    id: UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class EventBase(BaseModel):
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    location: Optional[str] = None
    meet_link: Optional[str] = None
    color: str = "#3B82F6"
    recurrence_rule: Optional[str] = None
    recurrence_end: Optional[datetime] = None


class EventCreate(EventBase):
    contact_ids: list[UUID] = []


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    location: Optional[str] = None
    meet_link: Optional[str] = None
    color: Optional[str] = None
    recurrence_rule: Optional[str] = None
    recurrence_end: Optional[datetime] = None
    contact_ids: Optional[list[UUID]] = None


class EventReschedule(BaseModel):
    start_time: datetime
    end_time: datetime


class EventResponse(EventBase):
    id: UUID
    contacts: list[ContactResponse] = []
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ExpandQuery(BaseModel):
    from_date: datetime
    to_date: datetime


class AIQuery(BaseModel):
    message: str


class AIAction(BaseModel):
    action: str          # "created" | "updated" | "deleted"
    event_id: Optional[str] = None
    event_title: Optional[str] = None
    message: Optional[str] = None


class AIResponse(BaseModel):
    answer: str
    actions: list[AIAction] = []


class ChatMessageResponse(BaseModel):
    id: UUID
    role: str
    content: str
    actions: list[AIAction] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class ParseNaturalRequest(BaseModel):
    text: str


class ParsedEventData(BaseModel):
    title: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    description: str | None = None
    location: str | None = None
    mentioned_names: list[str] = []


class ParseNaturalResponse(BaseModel):
    parsed_event: ParsedEventData
    contact_ids: list[UUID] = []
    unresolved_names: list[str] = []
