from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import JournalEntry
from schemas import JournalResponse, JournalSave

router = APIRouter(prefix="/api/journal", tags=["journal"])

KINDS = {"daily_plan", "weekly_plan", "weekly_review"}


def _check_kind(kind: str) -> None:
    if kind not in KINDS:
        raise HTTPException(status_code=400, detail=f"kind must be one of {sorted(KINDS)}")


@router.get("", response_model=JournalResponse)
async def get_entry(kind: str, period_start: date, db: AsyncSession = Depends(get_db)):
    """The ritual document for a period. Returns an empty entry if none was saved yet."""
    _check_kind(kind)
    entry = (
        await db.execute(
            select(JournalEntry).where(JournalEntry.kind == kind, JournalEntry.period_start == period_start)
        )
    ).scalar_one_or_none()
    if not entry:
        return JournalResponse(kind=kind, period_start=period_start, content="", completed_at=None)
    return entry


@router.put("", response_model=JournalResponse)
async def save_entry(body: JournalSave, db: AsyncSession = Depends(get_db)):
    """Create or update a ritual document; `completed` marks the ritual finished (or reopens it)."""
    _check_kind(body.kind)
    entry = (
        await db.execute(
            select(JournalEntry).where(JournalEntry.kind == body.kind, JournalEntry.period_start == body.period_start)
        )
    ).scalar_one_or_none()
    if not entry:
        entry = JournalEntry(kind=body.kind, period_start=body.period_start, content="")
        db.add(entry)
    if body.content is not None:
        entry.content = body.content
    if body.completed is True and entry.completed_at is None:
        entry.completed_at = datetime.now(timezone.utc)
    elif body.completed is False:
        entry.completed_at = None
    await db.commit()
    await db.refresh(entry)
    return entry
