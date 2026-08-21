"""PASETO v2.local authentication — token creation, verification, and cookie helpers.

Implements PASETO v2.local (XChaCha20-Poly1305 symmetric encryption) directly
using the cryptography library to avoid native libsodium dependencies.
"""

import json
import os
import secrets
from base64 import urlsafe_b64encode, urlsafe_b64decode
from datetime import datetime, timedelta, timezone

from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db

PASETO_SECRET_KEY = os.getenv("PASETO_SECRET_KEY", "")
COOKIE_DOMAIN = os.getenv("COOKIE_DOMAIN", "localhost")
SECURE_COOKIES = os.getenv("SECURE_COOKIES", "false").lower() == "true"
TOKEN_LIFETIME_DAYS = 7

PASETO_HEADER = b"v2.local."
NONCE_SIZE = 12


def _get_key_bytes() -> bytes:
    if not PASETO_SECRET_KEY:
        raise RuntimeError("PASETO_SECRET_KEY is not configured")
    try:
        key = bytes.fromhex(PASETO_SECRET_KEY)
    except ValueError:
        raise RuntimeError("PASETO_SECRET_KEY must be 64 hex characters (32 bytes)")
    if len(key) != 32:
        raise RuntimeError("PASETO_SECRET_KEY must decode to exactly 32 bytes")
    return key


def _b64_encode(data: bytes) -> str:
    return urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(s: str) -> bytes:
    padding = 4 - len(s) % 4
    if padding != 4:
        s += "=" * padding
    return urlsafe_b64decode(s)


async def create_token(data: dict) -> str:
    """Create a PASETO v2.local encrypted token.

    Args:
        data: Payload dict (sub, iat, exp will be auto-added).

    Returns:
        Encrypted PASETO token string.
    """
    key = _get_key_bytes()
    chacha = ChaCha20Poly1305(key)

    now = datetime.now(timezone.utc)
    payload = {
        **data,
        "iat": now.isoformat(),
        "exp": (now + timedelta(days=TOKEN_LIFETIME_DAYS)).isoformat(),
    }

    message = json.dumps(payload).encode("utf-8")
    footer = b""
    nonce = secrets.token_bytes(NONCE_SIZE)

    pre_auth = b"".join([
        PASETO_HEADER,
        _b64_encode(nonce).encode("ascii"),
        _b64_encode(footer).encode("ascii"),
    ])

    ciphertext = chacha.encrypt(nonce, message, pre_auth)
    body = nonce + ciphertext

    return PASETO_HEADER.decode("ascii") + _b64_encode(body)


async def verify_token(token: str) -> dict:
    """Decrypt and validate a PASETO v2.local token.

    Args:
        token: PASETO token string.

    Returns:
        Decoded payload dict.

    Raises:
        HTTPException 401 if invalid, expired, or tampered.
    """
    if not token:
        raise HTTPException(status_code=401, detail="Missing session token")

    try:
        if not token.startswith(PASETO_HEADER.decode("ascii")):
            raise HTTPException(status_code=401, detail="Invalid token format")

        key = _get_key_bytes()
        chacha = ChaCha20Poly1305(key)

        body_encoded = token[len(PASETO_HEADER):]
        body = _b64_decode(body_encoded)

        if len(body) <= NONCE_SIZE:
            raise HTTPException(status_code=401, detail="Invalid token")

        nonce = body[:NONCE_SIZE]
        ciphertext = body[NONCE_SIZE:]
        footer = b""

        pre_auth = b"".join([
            PASETO_HEADER,
            _b64_encode(nonce).encode("ascii"),
            _b64_encode(footer).encode("ascii"),
        ])

        plaintext = chacha.decrypt(nonce, ciphertext, pre_auth)
        payload = json.loads(plaintext.decode("utf-8"))

        exp = payload.get("exp")
        if exp:
            exp_dt = datetime.fromisoformat(exp)
            if exp_dt < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Session expired")

        return payload
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid session token")


async def get_current_user(request: Request, db: AsyncSession = Depends(get_db)):
    """FastAPI dependency — extract and validate the session cookie.

    Args:
        request: FastAPI Request object.
        db: Async DB session.

    Returns:
        The User ORM object for the authenticated session.
    """
    from models import User  # local import avoids a circular import with database.py

    token = request.cookies.get("session")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = await verify_token(token)
    user_id = payload.get("sub", "")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid session token")

    try:
        from uuid import UUID
        UUID(user_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid session token")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=401, detail="User no longer exists")
    return user


def set_auth_cookie(response: Response, token: str) -> None:
    """Set the session cookie on a response.

    Args:
        response: FastAPI Response object.
        token: PASETO token string.
    """
    response.set_cookie(
        key="session",
        value=token,
        httponly=True,
        secure=SECURE_COOKIES,
        # Lax (not Strict) — this cookie is set at the end of the Google OAuth redirect
        # chain, which is still "cross-site-initiated" for that one hop even though the
        # target is same-site. Strict cookies get silently dropped there; Lax survives it
        # while still blocking cross-site POST/CSRF.
        samesite="lax",
        max_age=TOKEN_LIFETIME_DAYS * 86400,
        domain=COOKIE_DOMAIN if COOKIE_DOMAIN != "localhost" else None,
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    """Clear the session cookie.

    Args:
        response: FastAPI Response object.
    """
    response.set_cookie(
        key="session",
        value="",
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",  # must match set_auth_cookie's attributes for the browser to clear it
        max_age=0,
        domain=COOKIE_DOMAIN if COOKIE_DOMAIN != "localhost" else None,
        path="/",
    )
