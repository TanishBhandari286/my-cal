from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Objective
from schemas import ObjectiveCreate, ObjectiveResponse, ObjectiveUpdate

router = APIRouter(prefix="/api/objectives", tags=["objectives"])


@router.get("", response_model=list[ObjectiveResponse])
async def list_objectives(week_start: str, db: AsyncSession = Depends(get_db)):
    """Objectives for the week starting on the given Monday (YYYY-MM-DD)."""
    from datetime import date

    try:
        ws = date.fromisoformat(week_start)
    except ValueError:
        raise HTTPException(status_code=400, detail="week_start must be YYYY-MM-DD")
    result = await db.execute(
        select(Objective).where(Objective.week_start == ws).order_by(Objective.created_at.asc())
    )
    return result.scalars().all()


@router.post("", response_model=ObjectiveResponse, status_code=201)
async def create_objective(body: ObjectiveCreate, db: AsyncSession = Depends(get_db)):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    obj = Objective(title=title, week_start=body.week_start)
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.put("/{objective_id}", response_model=ObjectiveResponse)
async def update_objective(objective_id: UUID, body: ObjectiveUpdate, db: AsyncSession = Depends(get_db)):
    obj = (await db.execute(select(Objective).where(Objective.id == objective_id))).scalar_one_or_none()
    if not obj:
        raise HTTPException(status_code=404, detail="Objective not found")
    if body.title is not None:
        if not body.title.strip():
            raise HTTPException(status_code=400, detail="Title cannot be empty")
        obj.title = body.title.strip()
    if body.completed is True and obj.completed_at is None:
        obj.completed_at = datetime.now(timezone.utc)
    elif body.completed is False:
        obj.completed_at = None
    await db.commit()
    await db.refresh(obj)
    return obj


@router.delete("/{objective_id}", status_code=204)
async def delete_objective(objective_id: UUID, db: AsyncSession = Depends(get_db)):
    obj = (await db.execute(select(Objective).where(Objective.id == objective_id))).scalar_one_or_none()
    if not obj:
        raise HTTPException(status_code=404, detail="Objective not found")
    await db.delete(obj)
    await db.commit()
