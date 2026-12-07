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

![CI](https://github.com/YordiMarte/v0/actions/workflows/ci.yml/badge.svg)

## Status

- **Complete locally**: registration, organizations, document upload and
  processing, retrieval with cited sources, confirmed actions, web app.
- **Online preview** (no assistant, no document processing): <your-vercel-url>
- **Demo video**: <your-link>

## Known limits

See the decision records in [docs/decisions](docs/decisions). Main ones: the
local model is small, retrieval is evaluated on a tiny fictional set, and the
free hosting tier cannot run the model or the worker.