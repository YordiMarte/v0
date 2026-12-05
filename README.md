# v0

An AI assistant that knows your company. Connect your documents, ask in plain
language, and get answers with the source cited.

**Status:** in development.

## Run locally

    Copy-Item .env.example .env
    docker compose up --build

API health check: http://localhost:8000/api/health/

## Architecture decisions

See [docs/decisions](docs/decisions).

## Run locally

    Copy-Item .env.example .env
    Copy-Item apps/web/.env.example apps/web/.env.local
    pnpm install
    docker compose --profile worker up --build
    pnpm dev

API: http://localhost:8000/api/health/ · Web: http://localhost:3000