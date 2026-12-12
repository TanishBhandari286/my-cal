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
| OPENAI_API_KEY | OpenAI API key for AI queries |
| DIGEST_EMAIL | Email to receive the daily digest (8:00 IST) |
| PASETO_SECRET_KEY | 32-byte hex key — generate with `openssl rand -hex 32` |
| ADMIN_USERNAME | Login username |
| ADMIN_PASSWORD | Login password |
| COOKIE_DOMAIN | Cookie domain (localhost for dev) |
| SECURE_COOKIES | Set to true for HTTPS, false for local HTTP dev |
| FRONTEND_URL | Frontend URL for CORS |

## Deploying to VPS

1. Generate a secret key:
   ```bash
   openssl rand -hex 32
   ```

2. Set in .env:
   ```
   PASETO_SECRET_KEY=<output from above>
   ADMIN_USERNAME=tanish
   ADMIN_PASSWORD=<strong password>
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
- `POST /api/auth/login` — Login (username + password), sets session cookie
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/me` — Returns current user info (refreshes session)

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
