from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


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


class TaskCreate(BaseModel):
    title: str
    notes: Optional[str] = None
    due_date: Optional[date] = None
    priority: int = Field(0, ge=0, le=3)
    estimate_minutes: Optional[int] = Field(None, ge=1, le=1440)
    tag: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    notes: Optional[str] = None
    due_date: Optional[date] = None
    priority: Optional[int] = Field(None, ge=0, le=3)
    estimate_minutes: Optional[int] = Field(None, ge=1, le=1440)
    tag: Optional[str] = None
    completed: Optional[bool] = None


class TaskResponse(BaseModel):
    id: UUID
    title: str
    notes: Optional[str] = None
    due_date: Optional[date] = None
    priority: int
    estimate_minutes: Optional[int] = None
    tag: Optional[str] = None
    actual_seconds: int = 0
    position: Optional[int] = None
    timer_started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class SubtaskCreate(BaseModel):
    title: str


class SubtaskUpdate(BaseModel):
    title: Optional[str] = None
    completed: Optional[bool] = None


class SubtaskResponse(BaseModel):
    id: UUID
    task_id: UUID
    title: str
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TaskDetailResponse(TaskResponse):
    subtasks: list[SubtaskResponse] = []


class JournalResponse(BaseModel):
    kind: str
    period_start: date
    content: str = ""
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class JournalSave(BaseModel):
    kind: str
    period_start: date
    content: Optional[str] = None
    completed: Optional[bool] = None


class ObjectiveCreate(BaseModel):
    title: str
    week_start: date


class ObjectiveUpdate(BaseModel):
    title: Optional[str] = None
    completed: Optional[bool] = None


class ObjectiveResponse(BaseModel):
    id: UUID
    title: str
    week_start: date
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# ── AI plan suggestion ───────────────────────────────────────────────────────

class PlanRequest(BaseModel):
    date: date


class PlanNumbers(BaseModel):
    window_start: str          # HH:MM, where planning starts (now, or the work-day start)
    window_end: str            # HH:MM, end of the work day
    planned_minutes: int       # open tasks for the day, 30m assumed where no estimate
    busy_minutes: int          # calendar events inside the window
    free_minutes: int          # window minus events
    missing_estimates: int


class PlanItem(BaseModel):
    task_id: UUID
    title: str
    reason: str = ""


class PlanEstimate(BaseModel):
    task_id: UUID
    title: str
    minutes: int = Field(ge=5, le=480)
    reason: str = ""


class PlanSuggestion(BaseModel):
    verdict: str               # fits | tight | overcommitted (computed in code, not by the model)
    numbers: PlanNumbers
    summary: str
    order: list[PlanItem] = []
    defer: list[PlanItem] = []
    pull: list[PlanItem] = []
    estimates: list[PlanEstimate] = []
    notes: list[str] = []


class PlanEstimateApply(BaseModel):
    task_id: UUID
    minutes: int = Field(ge=5, le=480)


class PlanApply(BaseModel):
    date: date
    order: list[UUID] = []
    defer: list[UUID] = []
    pull: list[UUID] = []
    estimates: list[PlanEstimateApply] = []
