from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from database import async_session
from services.digest_service import generate_and_send_daily_digest

router = APIRouter(prefix="/api/digest", tags=["digest"])


@router.post("/send-now")
async def send_digest_now():
    """Manually trigger the daily digest email."""
    result = await generate_and_send_daily_digest(lambda: async_session())
    return result
