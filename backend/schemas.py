from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, field_validator, model_validator


def _ensure_aware(dt: datetime) -> datetime:
    """Treat a naive datetime as UTC so tz-aware comparison/insert never 500s."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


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

    @field_validator("start_time", "end_time", mode="before")
    @classmethod
    def _coerce_aware(cls, v):
        if isinstance(v, datetime):
            return _ensure_aware(v)
        return v

    @model_validator(mode="after")
    def _validate_times(self):
        if self.start_time and self.end_time and self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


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
    contact_ids: Optional[list[UUID]] = None

    @field_validator("start_time", "end_time", mode="before")
    @classmethod
    def _coerce_aware(cls, v):
        if isinstance(v, datetime):
            return _ensure_aware(v)
        return v


class EventReschedule(BaseModel):
    start_time: datetime
    end_time: datetime

    @field_validator("start_time", "end_time", mode="before")
    @classmethod
    def _coerce_aware(cls, v):
        if isinstance(v, datetime):
            return _ensure_aware(v)
        return v

    @model_validator(mode="after")
    def _validate_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


class EventCompletionUpdate(BaseModel):
    completion_status: str  # "pending" | "completed" | "missed"


class EventResponse(EventBase):
    id: UUID
    completion_status: str = "pending"
    contacts: list[ContactResponse] = []
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class AIQuery(BaseModel):
    message: str


class AIAction(BaseModel):
    action: str          # "created" | "updated" | "deleted" | "confirm_required" | "set_event_completion" | "failed"
    event_id: Optional[str] = None
    event_title: Optional[str] = None
    message: Optional[str] = None
    # Only set when action == "confirm_required" — the frontend echoes these back
    # to POST /api/ai/confirm once the user approves. The server re-validates
    # ownership from scratch at that point; nothing here is trusted as-is.
    tool_name: Optional[str] = None
    tool_args: Optional[dict] = None


class AIConfirmRequest(BaseModel):
    tool_name: str
    tool_args: dict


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
