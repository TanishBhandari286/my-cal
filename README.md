# Personal Calendar

Self-hosted personal calendar with AI assistant, email notifications, and contact management.

## Quick Start

```bash
# Copy and configure environment
cp .env.example .env
# Edit .env with your Gmail app password, OpenAI API key, and auth credentials

# Build and start all services
docker compose up --build
```

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000

## Running Migrations

```bash
# After the containers are running:
docker compose exec backend alembic upgrade head

# To create a new migration after model changes:
docker compose exec backend alembic revision --autogenerate -m "description"
```

## Environment Variables

| Variable | Description |
|---|---|
| POSTGRES_DB | Database name (default: calendar) |
| POSTGRES_USER | Database user |
| POSTGRES_PASSWORD | Database password |
| DATABASE_URL | Async connection string (postgresql+asyncpg://...) |
| SMTP_HOST | SMTP server host (smtp.gmail.com) |
| SMTP_PORT | SMTP server port (587) |
| SMTP_USER | Gmail address for sending emails |
| SMTP_PASSWORD | Gmail app password |
| EMAIL_FROM | From address for outgoing emails |
| PASETO_SECRET_KEY | 32-byte hex key — generate with `openssl rand -hex 32` |
| ENCRYPTION_KEY | Fernet key used to encrypt each user's BYOK OpenAI key at rest — generate with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` |
| COOKIE_DOMAIN | Cookie domain (localhost for dev) |
| SECURE_COOKIES | Set to true for HTTPS, false for local HTTP dev |
| FRONTEND_URL | Frontend URL for CORS and for building the Google OAuth redirect URI |
| GOOGLE_CLIENT_ID | OAuth client ID from Google Cloud Console |
| GOOGLE_CLIENT_SECRET | OAuth client secret from Google Cloud Console |
| GOOGLE_REDIRECT_URI | Optional override; defaults to `{FRONTEND_URL}/api/auth/google/callback` |

There's no server-wide OpenAI key — each user brings their own (BYOK) after signing in,
choosing OpenAI or DeepSeek from the Settings page.

## Accounts

Sign-in is Google-only — there's no email/password. The OAuth consent screen requests
Calendar access as part of sign-in itself, so every account gets two-way Google Calendar
sync automatically (see below), with no separate "connect calendar" step. The OAuth
consent screen and client ID have to be created manually in the
[Google Cloud Console](https://console.cloud.google.com/apis/credentials) — gcloud has no
CLI surface for that part. Signing in with an email that already has an account (e.g. one
created before Google sign-in existed) links to that same account rather than creating a
duplicate.

## Google Calendar sync

Two-way sync against the user's primary Google Calendar:
- **App → Google**: creating/editing/deleting an event pushes to Google immediately.
- **Google → App**: a background job polls every 5 minutes using the Calendar API's
  incremental `syncToken`, pulling in anything created, changed, or deleted natively in
  Google Calendar. Events with attendees are matched against saved Contacts by email.
- The invite/update/cancellation emails this app sends are scoped to events created or
  edited *through the app* — Google already notifies attendees for events created
  natively there. The 10-minute reminder and post-meeting thank-you emails apply either
  way, as long as the attendee matches a saved Contact.
- Known limitation: no de-duplication on first connect — if the "same" meeting already
  exists on both sides before ever syncing, it'll show up twice rather than being merged.

## Deploying to VPS

1. Generate a secret key:
   ```bash
   openssl rand -hex 32
   ```

2. Set in .env:
   ```
   PASETO_SECRET_KEY=<output from above>
   ENCRYPTION_KEY=<python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())">
   COOKIE_DOMAIN=yourdomain.com
   SECURE_COOKIES=true
   FRONTEND_URL=https://yourdomain.com
   ```

3. Put Nginx in front (not Dockerized — install on host):
   - Reverse proxy port 3000 → yourdomain.com
   - Reverse proxy port 8000 → yourdomain.com/api
   - SSL via Certbot (Let's Encrypt)
   - Set: `proxy_cookie_flags Session secure samesite=strict`

4. Run: `docker compose up -d`
5. Run migration: `docker compose exec backend alembic upgrade head`

Nginx config snippet:
```nginx
server {
  listen 443 ssl;
  server_name yourdomain.com;
  
  location /api {
    proxy_pass http://localhost:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_cookie_flags Session secure samesite=strict;
  }
  
  location / {
    proxy_pass http://localhost:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

## API Endpoints

### Auth
- `GET /api/auth/google/login` — Redirects to Google's OAuth consent screen
- `GET /api/auth/google/callback` — Handles the OAuth redirect, signs in, sets session cookie
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/me` — Returns current user info (refreshes session)

### Settings
- `GET /api/settings/api-key` — Whether a BYOK key is stored, masked, and which provider
- `PUT /api/settings/api-key` — Store/replace the user's OpenAI or DeepSeek key
- `DELETE /api/settings/api-key` — Remove the stored key
- `GET /api/settings/google-calendar` — Connection status + last synced time
- `POST /api/settings/google-calendar/sync-now` — Manually trigger a sync

### Health
- `GET /health` — Service health check

### Events
- `POST /api/events` — Create event (optionally notify contacts)
- `GET /api/events` — List events with optional date range and search filters
- `GET /api/events/{id}` — Get event with contacts
- `PUT /api/events/{id}` — Update event (re-notifies contacts if time changed)
- `DELETE /api/events/{id}` — Delete event
- `PATCH /api/events/{id}/reschedule` — Reschedule event and notify contacts

### Contacts
- `POST /api/contacts` — Create contact
- `GET /api/contacts` — List all contacts
- `GET /api/contacts/{id}` — Get contact with upcoming events
- `PUT /api/contacts/{id}` — Update contact
- `DELETE /api/contacts/{id}` — Delete contact

### AI
- `POST /api/ai/query` — Natural language query against calendar data
