"""AI day-plan suggestions.

The numbers (planned time, free time, verdict) are computed here, in code. The model only proposes an
order, what to defer or pull in, missing estimates and short reasons; every id it returns is validated
against the tasks we sent, so it can never touch anything we didn't show it.

The model is reached through an OpenAI-compatible endpoint (a self-hosted Bifrost gateway):
    LLM_BASE_URL  e.g. http://bifrost:8080/v1
    LLM_API_KEY   key for the gateway
    LLM_MODEL     optional; if empty the first model from GET /models is used (for single-model keys)
"""

import json
import os
import re
from datetime import date, datetime, time, timedelta
from uuid import UUID

import pytz
from openai import AsyncOpenAI
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Event, Objective, Task
from schemas import PlanEstimate, PlanItem, PlanNumbers, PlanSuggestion
from services.digest_service import _occurrences_today

IST = pytz.timezone("Asia/Kolkata")
DEFAULT_ESTIMATE = 30
WORK_START = int(os.getenv("PLAN_WORK_START_HOUR", "9")) * 60
WORK_END = int(os.getenv("PLAN_WORK_END_HOUR", "17")) * 60
BACKLOG_LIMIT = 15


class PlanError(Exception):
    """Raised with a user-presentable message and an HTTP status."""

    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.message = message
        self.status = status


def is_configured() -> bool:
    return bool(os.getenv("LLM_BASE_URL") and os.getenv("LLM_API_KEY"))


def _hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _est(t: Task) -> int:
    return t.estimate_minutes or DEFAULT_ESTIMATE


def _merge_busy(intervals: list[tuple[int, int]], lo: int, hi: int) -> int:
    """Total minutes covered by the intervals, clipped to [lo, hi] and with overlaps counted once."""
    clipped = sorted((max(s, lo), min(e, hi)) for s, e in intervals if min(e, hi) > max(s, lo))
    total, cur_end = 0, lo
    for s, e in clipped:
        s = max(s, cur_end)
        if e > s:
            total += e - s
            cur_end = e
    return total


async def build_context(db: AsyncSession, day: date) -> dict:
    now = datetime.now(IST)
    today = now.date()
    day_start = IST.localize(datetime.combine(day, time(0, 0)))
    day_end = day_start + timedelta(days=1)

    # open tasks planned for the day (plus overdue ones when planning today)
    cond = Task.due_date == day
    if day == today:
        cond = or_(Task.due_date == day, Task.due_date < day)
    tasks = (
        await db.execute(
            select(Task)
            .where(Task.completed_at.is_(None), cond)
            .order_by(Task.position.asc().nulls_last(), Task.created_at.asc())
        )
    ).scalars().all()

    backlog = (
        await db.execute(
            select(Task)
            .where(Task.completed_at.is_(None), Task.due_date.is_(None))
            .order_by(Task.created_at.asc())
            .limit(BACKLOG_LIMIT)
        )
    ).scalars().all()

    events = (
        await db.execute(
            select(Event).where(
                or_(
                    Event.recurrence_rule.is_not(None),
                    and_(Event.start_time < day_end, Event.end_time > day_start),
                )
            )
        )
    ).scalars().all()
    occurrences = _occurrences_today(events, day_start, day_end)

    week_start = day - timedelta(days=day.weekday())
    objectives = (
        await db.execute(select(Objective).where(Objective.week_start == week_start).order_by(Objective.created_at))
    ).scalars().all()

    # planning window: from now (today) or the start of the work day, to the end of the work day
    win_start = WORK_START
    if day == today:
        win_start = max(WORK_START, now.hour * 60 + now.minute)
    win_end = WORK_END
    window = max(0, win_end - win_start)

    busy_intervals = []
    for o in occurrences:
        s = o["start"]
        s_min = s.hour * 60 + s.minute
        busy_intervals.append((s_min, s_min + int(round(o["hours"] * 60))))
    busy = _merge_busy(busy_intervals, win_start, win_end)
    free = max(0, window - busy)
    planned = sum(_est(t) for t in tasks)

    return {
        "day": day,
        "now": now,
        "tasks": tasks,
        "backlog": backlog,
        "occurrences": occurrences,
        "objectives": objectives,
        "numbers": PlanNumbers(
            window_start=_hhmm(win_start),
            window_end=_hhmm(win_end),
            planned_minutes=planned,
            busy_minutes=busy,
            free_minutes=free,
            missing_estimates=sum(1 for t in tasks if not t.estimate_minutes),
        ),
    }


def verdict_for(planned: int, free: int) -> str:
    if planned > free:
        return "overcommitted"
    if planned > free * 0.85:
        return "tight"
    return "fits"


PROMPT_FILE = os.getenv("PLAN_PROMPT_FILE", os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts", "day_planner.md"))

FALLBACK_PROMPT = (
    "You are a daily-planning assistant. Reply with ONLY a JSON object with keys summary, order, defer, pull, "
    "estimates, notes. order/defer/pull are lists of {task_id, reason}; estimates is a list of {task_id, minutes, reason}. "
    "Use only task_ids from the input; every task in tasks_today must be in exactly one of order or defer. "
    "The given numbers are authoritative."
)


def system_prompt() -> str:
    """The planner's instructions live in prompts/day_planner.md so they can be tuned without touching code."""
    try:
        with open(PROMPT_FILE, encoding="utf-8") as f:
            text = f.read().strip()
        if text:
            return text
    except OSError as e:
        print(f"[PLAN] Could not read prompt file {PROMPT_FILE}: {e}")
    return FALLBACK_PROMPT


def _task_json(t: Task) -> dict:
    return {
        "task_id": str(t.id),
        "title": t.title,
        "estimate_minutes": t.estimate_minutes,
        "channel": t.tag,
        "priority": t.priority > 0,
        "due_date": t.due_date.isoformat() if t.due_date else None,
    }


def _llm_payload(ctx: dict) -> dict:
    n = ctx["numbers"]
    return {
        "date": ctx["day"].isoformat(),
        "now": ctx["now"].strftime("%H:%M"),
        "planning_window": {"start": n.window_start, "end": n.window_end},
        "numbers": n.model_dump(),
        "tasks_today": [_task_json(t) for t in ctx["tasks"]],
        "calendar_events": [
            {"title": o["title"], "start": o["start"].strftime("%H:%M"), "minutes": int(round(o["hours"] * 60))}
            for o in ctx["occurrences"]
        ],
        "weekly_objectives": [o.title for o in ctx["objectives"]],
        "backlog": [_task_json(t) for t in ctx["backlog"]],
    }


def _extract_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("no JSON object found")
    return json.loads(text[start : end + 1])


async def _ask_llm(payload: dict) -> str:
    client = AsyncOpenAI(
        base_url=os.environ["LLM_BASE_URL"],
        api_key=os.environ["LLM_API_KEY"],
        timeout=float(os.getenv("LLM_TIMEOUT_SECONDS", "60")),
        max_retries=1,
    )
    model = os.getenv("LLM_MODEL", "").strip()
    if not model:
        # the key is limited to one model: use whatever the gateway lists first
        models = await client.models.list()
        model = models.data[0].id
    resp = await client.chat.completions.create(
        model=model,
        temperature=0.2,
        messages=[
            {"role": "system", "content": system_prompt()},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
        ],
    )
    return resp.choices[0].message.content or ""


def _short(v, limit=160) -> str:
    return str(v or "").strip()[:limit]


def validate(raw: dict, ctx: dict) -> PlanSuggestion:
    """Turn the model's JSON into a PlanSuggestion, dropping anything that isn't grounded in our data."""
    today_tasks = {str(t.id): t for t in ctx["tasks"]}
    backlog = {str(t.id): t for t in ctx["backlog"]}
    seen: set[str] = set()

    def items(key: str, pool: dict[str, Task]) -> list[PlanItem]:
        out = []
        for row in raw.get(key) or []:
            tid = str(row.get("task_id", "")) if isinstance(row, dict) else ""
            if tid in pool and tid not in seen:
                seen.add(tid)
                out.append(PlanItem(task_id=UUID(tid), title=pool[tid].title, reason=_short(row.get("reason"))))
        return out

    order = items("order", today_tasks)
    defer = items("defer", today_tasks)
    pull = items("pull", backlog)

    # any task the model forgot keeps its place, at the end of the order
    for tid, t in today_tasks.items():
        if tid not in seen:
            order.append(PlanItem(task_id=t.id, title=t.title, reason=""))

    estimates = []
    for row in raw.get("estimates") or []:
        if not isinstance(row, dict):
            continue
        tid = str(row.get("task_id", ""))
        t = today_tasks.get(tid) or backlog.get(tid)
        try:
            minutes = int(row.get("minutes"))
        except (TypeError, ValueError):
            continue
        if t is not None and not t.estimate_minutes and 10 <= minutes <= 240:
            estimates.append(PlanEstimate(task_id=t.id, title=t.title, minutes=minutes, reason=_short(row.get("reason"))))

    notes = [_short(n, 200) for n in (raw.get("notes") or []) if isinstance(n, str) and n.strip()][:5]
    n = ctx["numbers"]
    return PlanSuggestion(
        verdict=verdict_for(n.planned_minutes, n.free_minutes),
        numbers=n,
        summary=_short(raw.get("summary"), 400),
        order=order,
        defer=defer,
        pull=pull,
        estimates=estimates,
        notes=notes,
    )


async def suggest(db: AsyncSession, day: date) -> PlanSuggestion:
    if not is_configured():
        raise PlanError("The planning assistant isn't configured yet (LLM_BASE_URL and LLM_API_KEY).", 503)

    ctx = await build_context(db, day)
    if not ctx["tasks"] and not ctx["backlog"]:
        raise PlanError("There are no tasks to plan. Add a few tasks first.", 422)

    try:
        text = await _ask_llm(_llm_payload(ctx))
    except Exception as e:  # network, auth, model errors: never leak details to the client
        print(f"[PLAN] LLM request failed: {type(e).__name__}: {e}")
        raise PlanError("The AI service didn't respond. Check the Bifrost URL, key and model, then try again.")

    try:
        raw = _extract_json(text)
    except Exception:
        print(f"[PLAN] Unparseable model output: {text[:300]!r}")
        raise PlanError("The AI returned something I couldn't read. Try again.")

    return validate(raw, ctx)
