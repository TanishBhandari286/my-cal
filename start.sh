#!/bin/bash
set -e

cd "$(dirname "$0")"

# Copy .env if missing
if [ ! -f .env ]; then
    echo "→ Creating .env from .env.example"
    cp .env.example .env
    echo "⚠️  Edit .env with your keys before running this script"
    exit 1
fi

echo "→ Building and starting containers..."
docker compose -f docker-compose.prod.yml up -d --build

echo "→ Waiting for backend to be ready..."
until docker compose -f docker-compose.prod.yml exec -T backend python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=2)" > /dev/null 2>&1; do
    sleep 2
done

echo "→ Running database migrations..."
docker compose -f docker-compose.prod.yml exec -T backend alembic upgrade head

echo ""
echo "✓ All services up"
echo "  App: https://cal.tanish.cloud"
echo "  Sign in with Google to create your account"
