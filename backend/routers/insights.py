from datetime import datetime, timedelta
from collections import defaultdict

import pytz
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from auth import get_current_user
from database import get_db
from models import Event, User

router = APIRouter(prefix="/api/insights", tags=["insights"])

IST = pytz.timezone("Asia/Kolkata")


def compute_insights(events, now: datetime | None = None) -> dict:
    """Compute productivity and calendar analytics for a list of events.

    Shared by the /api/insights route and the weekly AI digest.
    """
    now = now or datetime.now(IST)
    today = now.date()

    # ── Week boundaries (Mon–Sun) ──────────────────────────
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week   = start_of_week + timedelta(days=6)

    # ── Last 8 weeks for sparkline ─────────────────────────
    weeks = []
    for i in range(7, -1, -1):
        ws = start_of_week - timedelta(weeks=i)
        we = ws + timedelta(days=6)
        weeks.append((ws, we))

    def to_ist(dt):
        if dt.tzinfo:
            return dt.astimezone(IST)
        return IST.localize(dt)

    def duration_h(ev):
        s = to_ist(ev.start_time)
        e = to_ist(ev.end_time)
        return max((e - s).total_seconds() / 3600, 0)

    # ── This week stats ────────────────────────────────────
    this_week_events = [
        ev for ev in events
        if start_of_week <= to_ist(ev.start_time).date() <= end_of_week
    ]
    this_week_hours = sum(duration_h(ev) for ev in this_week_events)

    # ── Today stats ────────────────────────────────────────
    today_events = [
        ev for ev in events
        if to_ist(ev.start_time).date() == today
    ]
    today_hours = sum(duration_h(ev) for ev in today_events)
    upcoming_today = [
        ev for ev in today_events
        if to_ist(ev.start_time) >= now
    ]

    # ── All-time stats ─────────────────────────────────────
    total_events = len(events)
    total_hours  = sum(duration_h(ev) for ev in events)

    # ── Weekly hours for sparkline (last 8 weeks) ──────────
    weekly_hours = []
    for ws, we in weeks:
        h = sum(
            duration_h(ev) for ev in events
            if ws <= to_ist(ev.start_time).date() <= we
        )
        weekly_hours.append(round(h, 2))

    # ── Hours by day of week (0=Mon … 6=Sun) ──────────────
    hours_by_dow = [0.0] * 7
    for ev in events:
        dow = to_ist(ev.start_time).weekday()
        hours_by_dow[dow] += duration_h(ev)
    hours_by_dow = [round(h, 2) for h in hours_by_dow]

    # ── Hours by hour of day (for heatmap) ────────────────
    activity_by_hour = [0.0] * 24
    for ev in events:
        hour = to_ist(ev.start_time).hour
        activity_by_hour[hour] += duration_h(ev)
    activity_by_hour = [round(h, 2) for h in activity_by_hour]

    # ── Events per month (last 6) ──────────────────────────
    events_by_month = {}
    for i in range(5, -1, -1):
        m = (now.replace(day=1) - timedelta(days=i * 28)).replace(day=1)
        key = m.strftime("%b")
        events_by_month[key] = 0
    for ev in events:
        s = to_ist(ev.start_time)
        key = s.strftime("%b")
        if key in events_by_month:
            events_by_month[key] += 1

    # ── Busiest day ────────────────────────────────────────
    day_counts: dict[str, int] = defaultdict(int)
    for ev in events:
        day_counts[to_ist(ev.start_time).strftime("%A")] += 1
    busiest_day = max(day_counts, key=day_counts.get) if day_counts else "—"

    # ── Peak hour ─────────────────────────────────────────
    peak_hour_idx = activity_by_hour.index(max(activity_by_hour)) if any(activity_by_hour) else 9
    peak_hour_label = datetime(2000, 1, 1, peak_hour_idx).strftime("%-I %p")

    # ── Avg events / week (last 8 weeks, excluding empty) ──
    non_zero = [w for w in weekly_hours if w > 0]
    avg_weekly_hours = round(sum(non_zero) / len(non_zero), 1) if non_zero else 0

    # ── Helper: productive events only ─────────────────────
    def is_productive(ev):
        return "#productive" in (ev.title or "").lower()

    # ── Productivity scoring ───────────────────────────────
    # Duration-based: 60 min = 10%, 30 min = 5%
    # Daily score capped at 100, weekly score uncapped
    def prod_score(total_minutes):
        return round((total_minutes / 60) * 10, 1)

    productive_today = [ev for ev in today_events if is_productive(ev)]
    productive_today_min = sum(duration_h(ev) * 60 for ev in productive_today)
    daily_score = min(prod_score(productive_today_min), 100)

    productive_this_week = [ev for ev in this_week_events if is_productive(ev)]
    productive_week_min = sum(duration_h(ev) * 60 for ev in productive_this_week)
    weekly_score = prod_score(productive_week_min)

    productive_all_time = len([ev for ev in events if is_productive(ev)])

    return {
        "this_week": {
            "events": len(this_week_events),
            "hours": round(this_week_hours, 1),
        },
        "today": {
            "events": len(today_events),
            "hours": round(today_hours, 1),
            "upcoming": len(upcoming_today),
        },
        "all_time": {
            "events": total_events,
            "hours": round(total_hours, 1),
        },
        "daily_productivity_score": daily_score,
        "weekly_productivity_score": weekly_score,
        "productive_today_min": round(productive_today_min),
        "productive_week_min": round(productive_week_min),
        "productive_this_week": len(productive_this_week),
        "productive_all_time": productive_all_time,
        "avg_weekly_hours": avg_weekly_hours,
        "busiest_day": busiest_day,
        "peak_hour": peak_hour_label,
        "weekly_hours": weekly_hours,          # last 8 weeks
        "hours_by_dow": hours_by_dow,          # Mon–Sun
        "activity_by_hour": activity_by_hour,  # 0–23
        "events_by_month": events_by_month,    # last 6 months
    }


@router.get("")
@router.get("/")
async def get_insights(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return productivity and calendar analytics for the insights page."""
    result = await db.execute(
        select(Event)
        .options(selectinload(Event.contacts))
        .where(Event.user_id == current_user.id)
        .order_by(Event.start_time.asc())
    )
    events = result.scalars().all()
    return compute_insights(events)
