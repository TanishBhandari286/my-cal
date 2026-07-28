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
docker compose up -d --build

echo "→ Waiting for backend to be ready..."
until curl -s http://localhost:8000/health > /dev/null 2>&1; do
    sleep 2
done

echo "→ Running database migrations..."
docker compose exec backend alembic upgrade head

echo ""
echo "✓ All services up"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:8000"
echo "  Sign up at /signup to create the first account"
