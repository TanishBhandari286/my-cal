from fastapi import APIRouter, Depends

from auth import get_current_user
from database import async_session
from models import User
from services.digest_service import generate_and_send_weekly_digest_for_user

router = APIRouter(prefix="/api/digest", tags=["digest"])


@router.post("/send-now")
async def send_digest_now(current_user: User = Depends(get_current_user)):
    """Manually trigger the caller's own weekly digest email."""
    async with async_session() as session:
        result = await generate_and_send_weekly_digest_for_user(session, current_user)
    return result
