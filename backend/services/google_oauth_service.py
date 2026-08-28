"""Google OAuth — authorization URL construction, code exchange, and profile extraction."""

import base64
import json
import os

import httpx

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
# `or` (not getenv's default param) so an empty-but-present env var — e.g. Docker Compose's
# ${GOOGLE_REDIRECT_URI:-} substitution — still falls through to the derived default.
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI") or f"{os.getenv('FRONTEND_URL', 'http://localhost:3000')}/api/auth/google/callback"

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"

# Calendar (full read/write) + basic profile, so sign-in and calendar sync
# happen in a single consent.
SCOPES = [
    "https://www.googleapis.com/auth/calendar",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "openid",
]


def build_authorize_url(state: str) -> str:
    """Build the URL to redirect the browser to for Google's consent screen."""
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        # Forces Google to always return a refresh_token, not just on the user's
        # very first-ever consent — otherwise a re-auth after revoking access
        # would silently leave us without one.
        "prompt": "consent",
        "state": state,
    }
    return f"{AUTHORIZE_URL}?{httpx.QueryParams(params)}"


async def exchange_code(code: str) -> dict:
    """Exchange an authorization code for access/refresh tokens + an id_token."""
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(TOKEN_URL, data={
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code",
        })
        resp.raise_for_status()
        return resp.json()


def decode_id_token(id_token: str) -> dict:
    """Decode the id_token's payload.

    No signature verification needed here: this token was just received directly
    from Google's token endpoint over an authenticated HTTPS request (not from a
    client-side redirect param), so the channel itself is already trusted.
    """
    payload_b64 = id_token.split(".")[1]
    padding = "=" * (-len(payload_b64) % 4)
    payload = base64.urlsafe_b64decode(payload_b64 + padding)
    return json.loads(payload)


def extract_profile(token_response: dict) -> dict:
    """Pull sub/email/name/picture out of a token exchange response's id_token."""
    claims = decode_id_token(token_response["id_token"])
    return {
        "google_id": claims["sub"],
        "email": claims["email"],
        "email_verified": claims.get("email_verified", False),
        "name": claims.get("name"),
        "picture": claims.get("picture"),
    }
