from datetime import date, datetime, timezone
from uuid import UUID

import pytz
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from models import Subtask, Task
from schemas import (
    SubtaskCreate, SubtaskResponse, SubtaskUpdate, TaskCreate, TaskDetailResponse, TaskResponse, TaskUpdate,
)

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

IST = pytz.timezone("Asia/Kolkata")


def _today() -> date:
    return datetime.now(IST).date()


@router.get("", response_model=list[TaskResponse])
async def list_tasks(
    view: str = "all",
    on: date | None = None,
    start: date | None = None,
    end: date | None = None,
    db: AsyncSession = Depends(get_db),
):
    """List tasks. view: today (overdue + due today, open), day (see `on`), upcoming, inbox (no date), done, all.

    view=range returns every task (open and completed) due between `start` and `end` inclusive.
    view=day returns everything planned for the date `on` (open and completed). For today's date it also
    includes open tasks that are overdue, so unfinished work rolls forward like a daily planner.
    """
    today = _today()
    stmt = select(Task)
    if view == "range":
        if not start or not end:
            raise HTTPException(status_code=400, detail="start and end are required for view=range")
        stmt = stmt.where(Task.due_date >= start, Task.due_date <= end)
    elif view == "day":
        day = on or today
        if day == today:
            stmt = stmt.where(or_(Task.due_date == day, and_(Task.completed_at.is_(None), Task.due_date < day)))
        else:
            stmt = stmt.where(Task.due_date == day)
    elif view == "today":
        stmt = stmt.where(Task.completed_at.is_(None), Task.due_date <= today)
    elif view == "upcoming":
        stmt = stmt.where(Task.completed_at.is_(None), Task.due_date > today)
    elif view == "inbox":
        stmt = stmt.where(Task.completed_at.is_(None), Task.due_date.is_(None))
    elif view == "done":
        stmt = stmt.where(Task.completed_at.is_not(None))
    elif view != "all":
        raise HTTPException(status_code=400, detail="Invalid view")

    if view == "done":
        stmt = stmt.order_by(Task.completed_at.desc())
    else:
        if view in ("day", "range"):
            # open tasks first (done sink to the bottom), then by creation so the order stays stable
            stmt = stmt.order_by(Task.completed_at.is_not(None), Task.position.asc().nulls_last(), Task.created_at.asc())
        else:
            stmt = stmt.order_by(Task.due_date.asc().nulls_last(), Task.priority.desc(), Task.created_at.asc())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=TaskResponse, status_code=201)
async def create_task(body: TaskCreate, db: AsyncSession = Depends(get_db)):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    tag = (body.tag or "").strip().lstrip("#") or None
    task = Task(
        title=title, notes=body.notes, due_date=body.due_date, priority=body.priority,
        estimate_minutes=body.estimate_minutes, tag=tag,
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return task


@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(task_id: UUID, body: TaskUpdate, db: AsyncSession = Depends(get_db)):
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    data = body.model_dump(exclude_unset=True)
    completed = data.pop("completed", None)
    if "title" in data and (data["title"] is None or not data["title"].strip()):
        raise HTTPException(status_code=400, detail="Title cannot be empty")
    if "priority" in data and data["priority"] is None:
        data.pop("priority")
    if "tag" in data:
        data["tag"] = (data["tag"] or "").strip().lstrip("#") or None
    for key, value in data.items():
        setattr(task, key, value)
    if completed is True and task.completed_at is None:
        _stop_timer(task)
        task.completed_at = datetime.now(timezone.utc)
    elif completed is False:
        task.completed_at = None

    await db.commit()
    await db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: UUID, db: AsyncSession = Depends(get_db)):
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    await db.delete(task)
    await db.commit()


def _stop_timer(task: Task) -> None:
    """Fold a running timer into actual_seconds."""
    if task.timer_started_at is not None:
        elapsed = int((datetime.now(timezone.utc) - task.timer_started_at).total_seconds())
        task.actual_seconds = (task.actual_seconds or 0) + max(elapsed, 0)
        task.timer_started_at = None


async def _get_task(db: AsyncSession, task_id: UUID) -> Task:
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/{task_id}", response_model=TaskDetailResponse)
async def get_task(task_id: UUID, db: AsyncSession = Depends(get_db)):
    task = (
        await db.execute(select(Task).where(Task.id == task_id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    subs = (
        await db.execute(select(Subtask).where(Subtask.task_id == task_id).order_by(Subtask.created_at.asc()))
    ).scalars().all()
    return TaskDetailResponse.model_validate(task).model_copy(
        update={"subtasks": [SubtaskResponse.model_validate(x) for x in subs]}
    )


@router.post("/{task_id}/timer/start", response_model=TaskResponse)
async def start_timer(task_id: UUID, db: AsyncSession = Depends(get_db)):
    task = await _get_task(db, task_id)
    if task.timer_started_at is None:
        task.timer_started_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(task)
    return task


@router.post("/{task_id}/timer/stop", response_model=TaskResponse)
async def stop_timer(task_id: UUID, db: AsyncSession = Depends(get_db)):
    task = await _get_task(db, task_id)
    _stop_timer(task)
    await db.commit()
    await db.refresh(task)
    return task


@router.post("/{task_id}/subtasks", response_model=SubtaskResponse, status_code=201)
async def add_subtask(task_id: UUID, body: SubtaskCreate, db: AsyncSession = Depends(get_db)):
    await _get_task(db, task_id)
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    sub = Subtask(task_id=task_id, title=title)
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return sub


@router.put("/subtasks/{subtask_id}", response_model=SubtaskResponse)
async def update_subtask(subtask_id: UUID, body: SubtaskUpdate, db: AsyncSession = Depends(get_db)):
    sub = (await db.execute(select(Subtask).where(Subtask.id == subtask_id))).scalar_one_or_none()
    if not sub:
        raise HTTPException(status_code=404, detail="Subtask not found")
    if body.title is not None:
        if not body.title.strip():
            raise HTTPException(status_code=400, detail="Title cannot be empty")
        sub.title = body.title.strip()
    if body.completed is True and sub.completed_at is None:
        sub.completed_at = datetime.now(timezone.utc)
    elif body.completed is False:
        sub.completed_at = None
    await db.commit()
    await db.refresh(sub)
    return sub


@router.delete("/subtasks/{subtask_id}", status_code=204)
async def delete_subtask(subtask_id: UUID, db: AsyncSession = Depends(get_db)):
    sub = (await db.execute(select(Subtask).where(Subtask.id == subtask_id))).scalar_one_or_none()
    if not sub:
        raise HTTPException(status_code=404, detail="Subtask not found")
    await db.delete(sub)
    await db.commit()
