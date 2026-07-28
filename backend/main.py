import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from auth import get_current_user
from database import async_session
from routers import ai, contacts, digest, events, insights, settings
from routers.auth_router import router as auth_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")
    scheduler.add_job(
        _send_weekly_digest,
        "cron",
        day_of_week="mon",
        hour=8,
        minute=0,
        id="weekly_digest",
        name="Weekly digest email",
    )
    scheduler.add_job(
        _send_meeting_reminders,
        "interval",
        minutes=1,
        id="meeting_reminders",
        name="Pre-meeting reminder emails",
    )
    scheduler.add_job(
        _send_meeting_thank_yous,
        "interval",
        minutes=2,
        id="meeting_thank_yous",
        name="Post-meeting thank-you emails",
    )
    scheduler.start()
    yield
    scheduler.shutdown()


async def _send_weekly_digest():
    from services.digest_service import send_weekly_digests_for_all_users
    await send_weekly_digests_for_all_users(async_session)


async def _send_meeting_reminders():
    from services.reminder_service import send_pending_reminders
    await send_pending_reminders(async_session)


async def _send_meeting_thank_yous():
    from services.reminder_service import send_pending_thank_yous
    await send_pending_thank_yous(async_session)


app = FastAPI(title="Personal Calendar", version="2.0.0", lifespan=lifespan)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Public routes (no auth)
app.include_router(auth_router)

# Protected API routes behind authentication
protected = APIRouter(dependencies=[Depends(get_current_user)])
protected.include_router(events.router)
protected.include_router(contacts.router)
protected.include_router(ai.router)
protected.include_router(digest.router)
protected.include_router(insights.router)
protected.include_router(settings.router)
app.include_router(protected)


@app.get("/health")
async def health():
    return {"status": "ok"}
