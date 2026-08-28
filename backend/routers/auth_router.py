"""Authentication router — Google Sign-In only."""

import logging
import os
import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import (
    clear_auth_cookie,
    create_token,
    get_current_user,
    set_auth_cookie,
    SECURE_COOKIES,
)
from database import async_session, get_db
from models import User
from services import google_oauth_service
from services.crypto_service import encrypt
from services.google_calendar_service import sync_user_calendar

router = APIRouter(prefix="/api/auth", tags=["auth"])

logger = logging.getLogger(__name__)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
STATE_COOKIE = "google_oauth_state"


@router.get("/google/login")
async def google_login(response: Response):
    """Redirect the browser to Google's consent screen."""
    state = secrets.token_urlsafe(24)
    redirect = RedirectResponse(google_oauth_service.build_authorize_url(state))
    redirect.set_cookie(
        key=STATE_COOKIE,
        value=state,
        httponly=True,
        secure=SECURE_COOKIES,
        # Must be Lax (not Strict) — this cookie needs to survive the top-level
        # cross-site redirect Google sends the browser back to us with.
        samesite="lax",
        max_age=300,
        path="/",
    )
    return redirect


@router.get("/google/callback")
async def google_callback(
    request: Request,
    background_tasks: BackgroundTasks,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    """Handle Google's redirect back: exchange the code, create/link the account, sign in."""
    if error or not code or not state:
        logger.warning("[AUTH] callback missing params — error=%r has_code=%s has_state=%s", error, bool(code), bool(state))
        return RedirectResponse(f"{FRONTEND_URL}/login?error=google_auth_failed")

    expected_state = request.cookies.get(STATE_COOKIE)
    if not expected_state or expected_state != state:
        logger.warning("[AUTH] state mismatch — cookie_present=%s", bool(expected_state))
        return RedirectResponse(f"{FRONTEND_URL}/login?error=invalid_state")

    try:
        token_response = await google_oauth_service.exchange_code(code)
        profile = google_oauth_service.extract_profile(token_response)
    except Exception as e:
        logger.warning("[AUTH] Google code exchange failed: %s", e)
        return RedirectResponse(f"{FRONTEND_URL}/login?error=google_auth_failed")

    logger.info("[AUTH] code exchange OK for %s (google_id=%s)", profile.get("email"), profile.get("google_id"))

    if not profile.get("email_verified"):
        # Account-linking-by-email below trusts this claim — an unverified email
        # could let someone sign in as a different existing account.
        logger.warning("[AUTH] rejected sign-in with unverified email: %s", profile.get("email"))
        return RedirectResponse(f"{FRONTEND_URL}/login?error=email_not_verified")

    result = await db.execute(select(User).where(User.google_id == profile["google_id"]))
    user = result.scalar_one_or_none()
    is_new_user = False

    if user is None:
        # Link a pre-existing account with the same email (e.g. one created before
        # Google sign-in existed) instead of creating a duplicate.
        result = await db.execute(select(User).where(User.email == profile["email"].lower()))
        user = result.scalar_one_or_none()
        if user is None:
            is_new_user = True
            user = User(email=profile["email"].lower())
            db.add(user)
        user.google_id = profile["google_id"]

    user.name = profile.get("name")
    user.picture = profile.get("picture")
    user.google_access_token_encrypted = encrypt(token_response["access_token"])
    if token_response.get("refresh_token"):
        # Google only returns a refresh_token when prompt=consent forces it — don't
        # overwrite a previously stored one with nothing if it's somehow absent.
        user.google_refresh_token_encrypted = encrypt(token_response["refresh_token"])

    await db.commit()
    await db.refresh(user)

    token = await create_token({"sub": str(user.id)})
    redirect_path = "/settings/api-key?onboarding=1" if is_new_user else "/calendar"
    logger.info("[AUTH] signed in user_id=%s is_new_user=%s -> redirecting to %s", user.id, is_new_user, redirect_path)
    redirect = RedirectResponse(f"{FRONTEND_URL}{redirect_path}")
    set_auth_cookie(redirect, token)
    redirect.delete_cookie(STATE_COOKIE, path="/", samesite="lax", secure=SECURE_COOKIES)

    background_tasks.add_task(_run_initial_sync, user.id)

    return redirect


async def _run_initial_sync(user_id):
    async with async_session() as session:
        result = await session.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if user:
            await sync_user_calendar(session, user)


@router.post("/logout")
async def logout(response: Response):
    """Clear the session cookie."""
    clear_auth_cookie(response)
    return {"ok": True}


@router.get("/me")
async def me(response: Response, user: User = Depends(get_current_user)):
    """Return current user info and refresh the session token."""
    token = await create_token({"sub": str(user.id)})
    set_auth_cookie(response, token)

    return {
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "has_api_key": bool(user.ai_api_key_encrypted),
        "google_connected": bool(user.google_refresh_token_encrypted),
    }
