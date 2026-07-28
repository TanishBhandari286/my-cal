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
| FRONTEND_URL | Frontend URL for CORS |

There's no server-wide OpenAI key — each user brings their own (BYOK) after signing up,
added via the Settings page. Only OpenAI keys are supported today.

## Accounts

Sign up at `/signup` with an email and password (no verification step). The very first
account ever created automatically inherits any pre-existing events/contacts in the
database. Forgot-password sends a 6-digit code to the account's email via the configured
SMTP settings.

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
- `POST /api/auth/signup` — Create an account (email + password), sets session cookie
- `POST /api/auth/login` — Login (email + password), sets session cookie
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/me` — Returns current user info (refreshes session)
- `POST /api/auth/forgot-password` — Emails a 6-digit reset code
- `POST /api/auth/reset-password` — Verifies the code and sets a new password

### Settings
- `GET /api/settings/api-key` — Whether a BYOK OpenAI key is stored, masked
- `PUT /api/settings/api-key` — Store/replace the user's OpenAI key
- `DELETE /api/settings/api-key` — Remove the stored key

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
