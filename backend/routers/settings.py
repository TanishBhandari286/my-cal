"""BYOK settings router — add/view/delete the user's own LLM API key and pick a provider."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models import User
from services.ai_providers import PROVIDERS
from services.crypto_service import decrypt, encrypt
from services.google_calendar_service import sync_user_calendar

router = APIRouter(prefix="/api/settings", tags=["settings"])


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
