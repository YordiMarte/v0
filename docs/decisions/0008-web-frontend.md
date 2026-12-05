# 0008. Web frontend

## Context

A minimal web app must let people register, upload documents, chat with the
assistant and confirm its actions. The API issues JWTs and has no CORS setup.

## Decisions

1. **Tokens live in httpOnly cookies set by the Next.js server**, not in
   localStorage. JavaScript in the page cannot read them, so an XSS cannot
   steal them.
2. **The browser only talks to Next.js**, which proxies to Django (a BFF). The
   API address stays private and no CORS configuration is needed.
3. **The proxy renews expired access tokens** on a 401 and replays the request
   once. Request bodies are buffered so they can be replayed.
4. **The proxy uses a closed allowlist** (organizations/... and auth/me) and
   rejects dot segments, so it cannot reach the admin or the token endpoints.
5. **Two layers against CSRF**: SameSite=Lax cookies and an Origin check on
   every write.
6. **Access control is enforced by the API**, never by the UI. Hiding the
   Delete button for members is only courtesy; the API answers 403.
7. **Route protection is client-side**: a 401 sends the user to /login. This
   avoids depending on server-side cookie reads while rendering.
8. **Model and document text is always rendered as text**, never as HTML.
9. **TanStack Query** for server state: polling while documents are
   processing, invalidation after mutations.
10. **pnpm workspace with Turborepo**, `apps/api` (Python) and `apps/web`.

## Consequences and limits

- Vercel limits request bodies to about 4.5 MB for functions, so uploads
  through the proxy cannot reach the API's 10 MB limit there. Uploading
  directly to S3 with a presigned URL is the fix.
- Long answers from a local model can exceed serverless time limits. The API
  needs a host with longer timeouts, or streaming.
- The API's login is case-sensitive on email while registration lowercases it.
  The web normalizes it; the proper fix is in the backend.
- Logging out forgets the refresh token but does not revoke it, because the API
  has no token blacklist yet.
- There is no Content-Security-Policy. It needs nonces with Next.js.
- API types are written by hand and can drift. Generating them from an OpenAPI
  schema would prevent that.
- Only pure logic is tested. Component and end-to-end tests (Playwright) are
  not written yet.
- Turborepo adds little with a single JavaScript app. It pays off when a
  second package, such as shared types, appears.