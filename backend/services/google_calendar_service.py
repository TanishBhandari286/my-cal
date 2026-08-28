"""Two-way sync with Google Calendar — push local changes, pull remote changes."""

import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from google.auth.exceptions import RefreshError
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Contact, Event, User
from services import google_oauth_service
from services.crypto_service import decrypt, encrypt
from services.event_colors import random_event_color

logger = logging.getLogger(__name__)

CALENDAR_ID = "primary"
INITIAL_SYNC_LOOKBACK_DAYS = 90
INITIAL_SYNC_LOOKAHEAD_DAYS = 180


class GoogleTokenExpired(Exception):
    """Raised when the stored Google refresh token is expired or revoked.

    The only recovery is for the user to re-authenticate with Google — no amount
    of retrying (or refreshing the access token) can revive a revoked refresh token.
    """

# Google auto-generates these from Contacts/Workspace features rather than the user
# actually scheduling something — noisy to import as real calendar events, and
# "birthday" in particular recurs yearly with no natural end date.
SKIPPED_EVENT_TYPES = {"birthday", "workingLocation"}


def _build_credentials(user: User) -> Optional[Credentials]:
    if not user.google_refresh_token_encrypted:
        return None
    return Credentials(
        token=decrypt(user.google_access_token_encrypted) if user.google_access_token_encrypted else None,
        refresh_token=decrypt(user.google_refresh_token_encrypted),
        token_uri=google_oauth_service.TOKEN_URL,
        client_id=google_oauth_service.GOOGLE_CLIENT_ID,
        client_secret=google_oauth_service.GOOGLE_CLIENT_SECRET,
        scopes=google_oauth_service.SCOPES,
    )


async def _get_service(db: AsyncSession, user: User):
    """Build an authenticated Calendar API client, persisting a refreshed access token if needed."""
    creds = _build_credentials(user)
    if creds is None:
        return None

    def _refresh_and_build():
        if not creds.valid:
            try:
                creds.refresh(GoogleAuthRequest())
            except Exception as e:
                # A revoked/expired refresh token surfaces here (invalid_grant). Re-raise
                # as a sentinel so the caller can mark the connection broken and stop
                # retrying every 5 minutes instead of logging a full traceback each run.
                raise GoogleTokenExpired(str(e)) from e
        return build("calendar", "v3", credentials=creds, cache_discovery=False)

    service = await asyncio.to_thread(_refresh_and_build)

    new_token = encrypt(creds.token)
    new_expiry = creds.expiry.replace(tzinfo=timezone.utc) if creds.expiry else None
    # Only persist + commit when the token actually changed — committing on every call
    # flushes unrelated pending changes from the surrounding request's session.
    if (
        user.google_access_token_encrypted != new_token
        or user.google_token_expires_at != new_expiry
    ):
        user.google_access_token_encrypted = new_token
        user.google_token_expires_at = new_expiry
        await db.commit()

    return service


def _parse_google_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _event_datetime(g_time: Optional[dict]) -> Optional[datetime]:
    """Google event start/end is either a timed `dateTime` or an all-day `date`."""
    if not g_time:
        return None
    if "dateTime" in g_time:
        return _parse_google_dt(g_time["dateTime"])
    if "date" in g_time:
        return datetime.fromisoformat(g_time["date"]).replace(tzinfo=timezone.utc)
    return None


def _to_google_body(event: Event) -> dict:
    body = {
        "summary": event.title,
        "description": event.description,
        "start": {"dateTime": event.start_time.isoformat()},
        "end": {"dateTime": event.end_time.isoformat()},
    }
    if event.location:
        body["location"] = event.location
    if event.contacts:
        body["attendees"] = [{"email": c.email} for c in event.contacts]
        # A meeting with no link yet (nobody typed one, the AI didn't invent one) gets
        # a real Google Meet room — requires conferenceDataVersion=1 on the API call.
        if not event.meet_link:
            body["conferenceData"] = {
                "createRequest": {
                    "requestId": str(uuid.uuid4()),
                    "conferenceSolutionKey": {"type": "hangoutsMeet"},
                }
            }
    return body


async def push_event(db: AsyncSession, user: User, event: Event) -> None:
    """Best-effort create/update of a local event on Google Calendar. Never raises."""
    try:
        service = await _get_service(db, user)
        if service is None:
            return
        body = _to_google_body(event)

        def _call():
            if event.google_event_id:
                return service.events().update(
                    calendarId=event.google_calendar_id or CALENDAR_ID,
                    eventId=event.google_event_id,
                    body=body,
                    sendUpdates="none",  # our own invite/update emails already cover this
                    conferenceDataVersion=1,  # no-op unless body carries conferenceData
                ).execute()
            return service.events().insert(
                calendarId=CALENDAR_ID,
                body=body,
                sendUpdates="none",
                conferenceDataVersion=1,
            ).execute()

        result = await asyncio.to_thread(_call)
        event.google_event_id = result["id"]
        event.google_calendar_id = CALENDAR_ID
        event.google_updated_at = _parse_google_dt(result.get("updated"))
        if not event.meet_link and result.get("hangoutLink"):
            event.meet_link = result["hangoutLink"]
        await db.commit()
    except Exception as e:
        logger.warning("[GOOGLE SYNC] push_event failed for event %s: %s", event.id, e)


async def delete_event_on_google(
    db: AsyncSession, user: User, google_event_id: Optional[str], google_calendar_id: Optional[str] = None
) -> None:
    """Best-effort delete on Google Calendar. Tolerates the event already being gone."""
    if not google_event_id:
        return
    try:
        service = await _get_service(db, user)
        if service is None:
            return

        def _call():
            service.events().delete(
                calendarId=google_calendar_id or CALENDAR_ID,
                eventId=google_event_id,
                sendUpdates="none",
            ).execute()

        await asyncio.to_thread(_call)
    except HttpError as e:
        if e.resp.status not in (404, 410, 400):
            logger.warning("[GOOGLE SYNC] delete_event_on_google failed: %s", e)
    except Exception as e:
        logger.warning("[GOOGLE SYNC] delete_event_on_google failed: %s", e)


async def _match_contacts_by_email(db: AsyncSession, user: User, emails: list[str]) -> list[Contact]:
    if not emails:
        return []
    result = await db.execute(
        select(Contact).where(Contact.user_id == user.id, Contact.email.in_(emails))
    )
    return result.scalars().all()


async def _mark_connection_broken(db: AsyncSession, user: User) -> None:
    """Clear Google credentials so the connection is treated as disconnected.

    The frontend reads `connected` from the settings endpoint; nulling these fields
    makes it prompt for re-auth instead of silently retrying a dead refresh token.
    """
    user.google_refresh_token_encrypted = None
    user.google_access_token_encrypted = None
    user.google_sync_token = None
    user.google_last_synced_at = None
    await db.commit()


async def sync_user_calendar(db: AsyncSession, user: User) -> dict:
    """Push any not-yet-synced local events, then pull remote changes since the last sync.

    Notification emails (invite/update/cancelled) are intentionally NOT sent for anything
    detected here — those are exclusive to actions taken through this app. Google already
    notifies attendees for events created natively there.
    """
    try:
        service = await _get_service(db, user)
    except GoogleTokenExpired:
        logger.warning("Google refresh token expired/revoked for %s", user.email)
        await _mark_connection_broken(db, user)
        return {"status": "token_expired"}

    if service is None:
        return {"status": "not_connected"}

    pushed = 0
    result = await db.execute(
        select(Event).where(Event.user_id == user.id, Event.google_event_id.is_(None))
    )
    for event in result.scalars().all():
        await push_event(db, user, event)
        pushed += 1

    result = await db.execute(
        select(Event).where(Event.user_id == user.id, Event.google_event_id.isnot(None))
    )
    events_by_google_id: dict[str, Event] = {ev.google_event_id: ev for ev in result.scalars().all()}

    sync_token = user.google_sync_token
    list_kwargs = {"calendarId": CALENDAR_ID, "singleEvents": True, "showDeleted": True}
    if sync_token:
        list_kwargs["syncToken"] = sync_token
    else:
        now = datetime.now(timezone.utc)
        list_kwargs["timeMin"] = (now - timedelta(days=INITIAL_SYNC_LOOKBACK_DAYS)).isoformat()
        # Only bounded on the very first sync — without this, a yearly-recurring
        # all-day event (birthdays being the worst offender) expands via
        # singleEvents=True into one row per future year, indefinitely.
        list_kwargs["timeMax"] = (now + timedelta(days=INITIAL_SYNC_LOOKAHEAD_DAYS)).isoformat()

    pulled = 0
    deleted = 0
    next_sync_token = sync_token
    page_token = None
    full_resync_needed = False

    try:
        while True:
            kwargs = dict(list_kwargs)
            if page_token:
                kwargs["pageToken"] = page_token

            def _call(kwargs=kwargs):
                return service.events().list(**kwargs).execute()

            page = await asyncio.to_thread(_call)

            for g_event in page.get("items", []):
                g_id = g_event["id"]

                if g_event.get("eventType") in SKIPPED_EVENT_TYPES:
                    continue

                if g_event.get("status") == "cancelled":
                    local = events_by_google_id.get(g_id)
                    if local:
                        await db.delete(local)
                        deleted += 1
                    continue

                start = _event_datetime(g_event.get("start"))
                end = _event_datetime(g_event.get("end"))
                if not start or not end:
                    continue  # skip malformed entries rather than crash the sync

                attendee_emails = [a["email"] for a in g_event.get("attendees", []) if a.get("email")]
                matched_contacts = await _match_contacts_by_email(db, user, attendee_emails)

                local = events_by_google_id.get(g_id)
                if local:
                    local.title = g_event.get("summary") or local.title
                    local.description = g_event.get("description")
                    local.start_time = start
                    local.end_time = end
                    local.location = g_event.get("location")
                    local.google_updated_at = _parse_google_dt(g_event.get("updated"))
                    if matched_contacts:
                        local.contacts = matched_contacts
                else:
                    db.add(Event(
                        user_id=user.id,
                        title=g_event.get("summary") or "(No title)",
                        description=g_event.get("description"),
                        start_time=start,
                        end_time=end,
                        location=g_event.get("location"),
                        color=random_event_color(),
                        google_event_id=g_id,
                        google_calendar_id=CALENDAR_ID,
                        google_updated_at=_parse_google_dt(g_event.get("updated")),
                        contacts=matched_contacts,
                    ))
                pulled += 1

            page_token = page.get("nextPageToken")
            if not page_token:
                next_sync_token = page.get("nextSyncToken", next_sync_token)
                break
    except RefreshError as e:
        # The access token looked valid, but the underlying refresh token is dead —
        # Google surfaced it mid-call. Mark the connection broken, don't retry.
        logger.warning("Google refresh token expired/revoked for %s", user.email)
        await _mark_connection_broken(db, user)
        return {"status": "token_expired"}
    except HttpError as e:
        if e.resp.status == 410:
            # Sync token too old/invalid — drop it so the next run does a full resync.
            user.google_sync_token = None
            full_resync_needed = True
        else:
            logger.warning("[GOOGLE SYNC] events.list failed for %s: %s", user.email, e)

    if not full_resync_needed:
        user.google_sync_token = next_sync_token
    user.google_last_synced_at = datetime.now(timezone.utc)
    await db.commit()

    return {"status": "ok", "pushed": pushed, "pulled": pulled, "deleted": deleted}
