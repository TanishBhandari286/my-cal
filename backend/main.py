import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from auth import get_current_user
from database import async_session
from routers import ai, contacts, digest, events, assistant, insights, journal, objectives, plan, tasks
from routers.auth_router import router as auth_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")
    scheduler.add_job(
        _send_daily_digest,
        "cron",
        hour=8,
        minute=0,
        id="daily_digest",
        name="Daily digest email",
    )
    scheduler.start()
    yield
    scheduler.shutdown()


async def _send_daily_digest():
    from services.digest_service import generate_and_send_daily_digest
    await generate_and_send_daily_digest(lambda: async_session())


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
protected.include_router(tasks.router)
protected.include_router(objectives.router)
protected.include_router(journal.router)
protected.include_router(plan.router)
protected.include_router(assistant.router)
protected.include_router(ai.router)
protected.include_router(digest.router)
protected.include_router(insights.router)
app.include_router(protected)


@app.get("/health")
async def health():
    return {"status": "ok"}
