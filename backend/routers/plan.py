from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Task
from schemas import PlanApply, PlanRequest, PlanSuggestion
from services import plan_service

router = APIRouter(prefix="/api/plan", tags=["plan"])


@router.get("/status")
async def status():
    """Whether the AI planner is configured (so the UI can explain instead of failing)."""
    return {"configured": plan_service.is_configured()}


@router.post("/suggest", response_model=PlanSuggestion)
async def suggest(body: PlanRequest, db: AsyncSession = Depends(get_db)):
    try:
        return await plan_service.suggest(db, body.date)
    except plan_service.PlanError as e:
        raise HTTPException(status_code=e.status, detail=e.message)


@router.post("/apply")
async def apply(body: PlanApply, db: AsyncSession = Depends(get_db)):
    """Apply the suggestions the user ticked: order, deferrals, pulls and estimates."""
    ids = set(body.order) | set(body.defer) | set(body.pull) | {e.task_id for e in body.estimates}
    if not ids:
        return {"updated": 0}
    found = {
        t.id: t for t in (await db.execute(select(Task).where(Task.id.in_(ids)))).scalars().all()
    }
    if len(found) != len(ids):
        raise HTTPException(status_code=400, detail="One or more tasks no longer exist")

    updated = 0
    for pos, tid in enumerate(body.order, start=1):
        t = found[tid]
        if t.completed_at is None:
            t.position = pos
            t.due_date = body.date  # overdue tasks become part of this day
            updated += 1
    for tid in body.pull:
        t = found[tid]
        if t.completed_at is None:
            t.due_date = body.date
            t.position = None
            updated += 1
    for tid in body.defer:
        t = found[tid]
        if t.completed_at is None:
            t.due_date = body.date + timedelta(days=1)
            t.position = None
            updated += 1
    for e in body.estimates:
        found[e.task_id].estimate_minutes = e.minutes
        updated += 1

    await db.commit()
    return {"updated": updated}
