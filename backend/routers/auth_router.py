"""Authentication router — login, logout, me."""

import os
import secrets
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from auth import (
    clear_auth_cookie,
    create_token,
    get_current_user,
    set_auth_cookie,
    TOKEN_LIFETIME_DAYS,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "tanish")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")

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


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    ok: bool


@router.post("/login")
async def login(body: LoginRequest, request: Request, response: Response):
    """Authenticate with username/password, set session cookie."""
    ip = request.client.host if request.client else "unknown"

    if not _check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many attempts — wait a minute")

    if not secrets.compare_digest(body.username, ADMIN_USERNAME):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not secrets.compare_digest(body.password, ADMIN_PASSWORD):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = await create_token({"sub": body.username})
    set_auth_cookie(response, token)
    return {"ok": True}


@router.post("/logout")
async def logout(response: Response):
    """Clear the session cookie."""
    clear_auth_cookie(response)
    return {"ok": True}


@router.get("/me")
async def me(request: Request, response: Response, username: str = Depends(get_current_user)):
    """Return current user info and refresh the session token."""
    token = await create_token({"sub": username})
    set_auth_cookie(response, token)

    expires_at = datetime.now(timezone.utc) + timedelta(days=TOKEN_LIFETIME_DAYS)
    return {
        "username": username,
        "token_expires": expires_at.isoformat(),
    }
