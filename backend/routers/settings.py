"""BYOK settings router — add/view/delete the user's own LLM API key and pick a provider."""

import io
import os

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models import User
from services.ai_providers import PROVIDERS
from services.crypto_service import decrypt, encrypt
from services.google_calendar_service import sync_user_calendar

router = APIRouter(prefix="/api/settings", tags=["settings"])

# Gmail (and most inbox providers) clip an entire HTML email around ~102KB — a banner
# has to leave real room for the rest of the template, so this caps well under that
# rather than at some theoretical per-image limit.
MAX_BANNER_BYTES = 200 * 1024
MAX_BANNER_WIDTH = 2000
MAX_BANNER_HEIGHT = 800
MIN_BANNER_WIDTH = 200
MIN_BANNER_HEIGHT = 40
_BANNER_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


def _public_banner_url(user_id) -> str:
    base = os.getenv("FRONTEND_URL", "https://cal.tanish.cloud").rstrip("/")
    return f"{base}/api/public/banner/{user_id}"


class ApiKeyRequest(BaseModel):
    api_key: str
    provider: str = "openai"


def _mask(api_key: str) -> str:
    if len(api_key) <= 8:
        return "sk-..." + api_key[-2:]
    return f"{api_key[:5]}...{api_key[-4:]}"


@router.get("/api-key")
async def get_api_key(user: User = Depends(get_current_user)):
    if not user.ai_api_key_encrypted:
        return {"has_key": False, "masked": None, "provider": user.ai_provider}
    return {
        "has_key": True,
        "masked": _mask(decrypt(user.ai_api_key_encrypted)),
        "provider": user.ai_provider,
    }


@router.put("/api-key")
async def set_api_key(
    body: ApiKeyRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if body.provider not in PROVIDERS:
        raise HTTPException(status_code=400, detail=f"Unsupported provider — choose one of: {', '.join(PROVIDERS)}")

    key = body.api_key.strip()
    if not key.startswith("sk-"):
        raise HTTPException(status_code=400, detail="That doesn't look like a valid API key (expected it to start with 'sk-')")

    user.ai_api_key_encrypted = encrypt(key)
    user.ai_provider = body.provider
    await db.commit()
    return {"has_key": True, "masked": _mask(key), "provider": user.ai_provider}


@router.delete("/api-key", status_code=204)
async def delete_api_key(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.ai_api_key_encrypted = None
    await db.commit()


@router.get("/google-calendar")
async def get_google_calendar_status(user: User = Depends(get_current_user)):
    return {
        "connected": bool(user.google_refresh_token_encrypted),
        "last_synced_at": user.google_last_synced_at,
    }


@router.post("/google-calendar/sync-now")
async def sync_google_calendar_now(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await sync_user_calendar(db, user)
    if result["status"] == "not_connected":
        raise HTTPException(status_code=400, detail="Google Calendar isn't connected")
    if result["status"] == "token_expired":
        raise HTTPException(
            status_code=401,
            detail="Google authorization expired — reconnect your Google Calendar",
        )
    return result


@router.get("/banner")
async def get_banner(user: User = Depends(get_current_user)):
    return {
        "has_custom_banner": bool(user.banner_image),
        "url": _public_banner_url(user.id),
    }


@router.post("/banner")
async def upload_banner(
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in _BANNER_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Banner must be a JPEG, PNG, or WEBP image")

    data = await file.read()
    if len(data) > MAX_BANNER_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"Banner must be under {MAX_BANNER_BYTES // 1024}KB — large images get clipped or slow to load in email",
        )

    try:
        img = Image.open(io.BytesIO(data))
        width, height = img.size
        img.verify()  # raises if the file is truncated/corrupt; must come after reading .size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(status_code=400, detail="That doesn't look like a valid image file")

    if width > MAX_BANNER_WIDTH or height > MAX_BANNER_HEIGHT:
        raise HTTPException(
            status_code=400,
            detail=f"Banner must be at most {MAX_BANNER_WIDTH}×{MAX_BANNER_HEIGHT}px — it renders full-width at the top of the email",
        )
    if width < MIN_BANNER_WIDTH or height < MIN_BANNER_HEIGHT:
        raise HTTPException(status_code=400, detail=f"Banner must be at least {MIN_BANNER_WIDTH}×{MIN_BANNER_HEIGHT}px")

    user.banner_image = data
    user.banner_content_type = file.content_type
    await db.commit()

    return {"has_custom_banner": True, "url": _public_banner_url(user.id)}


@router.delete("/banner", status_code=204)
async def delete_banner(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.banner_image = None
    user.banner_content_type = None
    await db.commit()
