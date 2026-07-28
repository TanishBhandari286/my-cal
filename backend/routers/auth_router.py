"""Authentication router — signup, login, logout, me, password reset."""

import secrets
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from auth import (
    clear_auth_cookie,
    create_token,
    get_current_user,
    hash_password,
    set_auth_cookie,
    verify_password,
    TOKEN_LIFETIME_DAYS,
)
from database import get_db
from models import Contact, Event, PasswordResetCode, User
from services.email_service import send_password_reset_email

router = APIRouter(prefix="/api/auth", tags=["auth"])

RESET_CODE_LIFETIME_MINUTES = 15

_login_attempts: dict[str, list[float]] = {}


def _check_rate_limit(ip: str) -> bool:
    """Check if IP has exceeded 5 attempts in the last 60 seconds."""
    now = time.time()
    window = 60
    max_attempts = 5

    attempts = _login_attempts.get(ip, [])
    attempts = [t for t in attempts if now - t < window]

    if len(attempts) >= max_attempts:
        _login_attempts[ip] = attempts
        return False

    attempts.append(now)
    _login_attempts[ip] = attempts
    return True


class SignupRequest(BaseModel):
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str


@router.post("/signup")
async def signup(body: SignupRequest, response: Response, db: AsyncSession = Depends(get_db)):
    """Register a new account with email + password."""
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    email = body.email.lower()

    existing = await db.execute(select(User).where(User.email == email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    is_first_user = (await db.execute(select(func.count()).select_from(User))).scalar_one() == 0

    user = User(email=email, password_hash=hash_password(body.password))
    db.add(user)
    await db.flush()  # get user.id

    if is_first_user:
        # Adopt any pre-existing data created before multi-tenancy existed.
        await db.execute(update(Event).where(Event.user_id.is_(None)).values(user_id=user.id))
        await db.execute(update(Contact).where(Contact.user_id.is_(None)).values(user_id=user.id))

    await db.commit()

    token = await create_token({"sub": str(user.id)})
    set_auth_cookie(response, token)
    return {"ok": True}


@router.post("/login")
async def login(body: LoginRequest, request: Request, response: Response, db: AsyncSession = Depends(get_db)):
    """Authenticate with email/password, set session cookie."""
    ip = request.client.host if request.client else "unknown"

    if not _check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many attempts — wait a minute")

    email = body.email.lower()
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = await create_token({"sub": str(user.id)})
    set_auth_cookie(response, token)
    return {"ok": True}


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

    expires_at = datetime.now(timezone.utc) + timedelta(days=TOKEN_LIFETIME_DAYS)
    return {
        "email": user.email,
        "has_api_key": bool(user.ai_api_key_encrypted),
        "token_expires": expires_at.isoformat(),
    }


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Email a one-time reset code if the address is registered.

    Always returns a generic success message to avoid leaking which emails are registered.
    """
    email = body.email.lower()
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if user is not None:
        code = f"{secrets.randbelow(1_000_000):06d}"
        reset_code = PasswordResetCode(
            user_id=user.id,
            code_hash=hash_password(code),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=RESET_CODE_LIFETIME_MINUTES),
        )
        db.add(reset_code)
        await db.commit()
        send_password_reset_email(user.email, code)

    return {"ok": True, "message": "If that email is registered, a reset code has been sent."}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Verify a reset code and set a new password."""
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    email = body.email.lower()
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=400, detail="Invalid or expired code")

    codes_result = await db.execute(
        select(PasswordResetCode)
        .where(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False),
            PasswordResetCode.expires_at > datetime.now(timezone.utc),
        )
        .order_by(PasswordResetCode.created_at.desc())
    )
    candidates = codes_result.scalars().all()

    matched = next((c for c in candidates if verify_password(body.code, c.code_hash)), None)
    if matched is None:
        raise HTTPException(status_code=400, detail="Invalid or expired code")

    matched.used = True
    user.password_hash = hash_password(body.new_password)
    await db.commit()

    return {"ok": True}
