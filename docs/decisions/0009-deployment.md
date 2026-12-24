# 0009. Deployment

## Context

The project must be deployable by one developer at no cost and without a
payment card. Free hosting cannot run a language model, the embedding model or
a background worker, but it can run the stateless parts.

## Decisions

1. **Production readiness is separate from where it is deployed.** A production
   image, hardened settings and a CI that verifies both work on any host.
2. **Hardening is switched on by `DJANGO_PRODUCTION`**, not by DEBUG, so the
   test suite keeps running over plain HTTP. CI runs `check --deploy` with
   production settings and fails on any warning.
3. **The health probe is exempt from the HTTPS redirect**, since platform
   probes use plain HTTP and a redirect would make the service look down.
4. **WhiteNoise serves static files**, so the admin works with DEBUG off
   without a separate web server.
5. **The container runs as an unprivileged user** and never contains `.env`.
6. **Migrations can run on startup** (`RUN_MIGRATIONS`), safe only with one
   instance. The free plan has no release step.
7. **The assistant has a feature switch.** A deployment without a model
   answers 503 with a clear message instead of failing halfway.
8. **Logs go to stdout**, because with DEBUG off Django prints nothing.
9. **Online preview**: Vercel (web), Render (API), Supabase (PostgreSQL, through
   the IPv4 session pooler). The full system is demonstrated locally.

## Consequences and limits

- The preview has no assistant and no document processing.
- Render's free tier sleeps when idle and wakes slowly; Supabase pauses free
  projects after a week without activity.
- Uploaded files live on an ephemeral disk. Object storage (S3 or compatible)
  is required for anything real.
- Through Vercel, uploads are capped near 4.5 MB.
- HSTS starts at one hour and must be raised after HTTPS is verified.
- Several instances would race on startup migrations: a release step is needed.
- Real production needs a host that does not sleep, a worker, object storage
  and a model (hosted API or a machine that can run one). That means paid
  infrastructure.
- If deploying `apps/api` as a Vercel Django service, keep a `requirements.txt`
  in that service root so Vercel installs the production dependencies. Configure
  `DJANGO_SECRET_KEY` and a hosted PostgreSQL `DATABASE_URL` in Vercel before
  building; the local Docker hostname `db` is not reachable from Vercel.