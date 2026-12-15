"""End-of-day rollover: unfinished tasks go back to the backlog."""
from datetime import datetime

import pytz
from sqlalchemy import update

from models import Task

IST = pytz.timezone("Asia/Kolkata")


async def move_unfinished_to_backlog(session_factory, include_today: bool) -> int:
    """Undated tasks form the backlog. At end of day (include_today) today's open tasks move there;
    otherwise only earlier days' leftovers do (a catch-up for when the server was down at midnight)."""
    today = datetime.now(IST).date()
    due = Task.due_date <= today if include_today else Task.due_date < today
    async with session_factory() as session:
        res = await session.execute(
            update(Task)
            .where(Task.completed_at.is_(None), Task.timer_started_at.is_(None), due)
            .values(due_date=None, position=None)
        )
        await session.commit()
    n = res.rowcount or 0
    if n:
        print(f"[ROLLOVER] Moved {n} unfinished task(s) to the backlog")
    return n
