"""Unauthenticated routes — content that email clients and browsers fetch without a session."""

from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import RedirectResponse, Response
from sqlalchemy import select

from database import async_session
from models import User
from services.email_service import DEFAULT_BANNER_URL

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/banner/{user_id}")
async def get_user_banner(user_id: UUID):
    """Serve a user's custom email banner, or redirect to the generic default.

    Public by design — this URL is embedded as an <img src> in outgoing email,
    which email clients fetch with no auth and no cookies.
    """
    async with async_session() as db:
        result = await db.execute(
            select(User.banner_image, User.banner_content_type).where(User.id == user_id)
        )
        row = result.first()

    if not row or not row.banner_image:
        return RedirectResponse(DEFAULT_BANNER_URL, status_code=307)

    return Response(
        content=row.banner_image,
        media_type=row.banner_content_type or "image/jpeg",
        headers={"Cache-Control": "public, max-age=3600"},
    )
