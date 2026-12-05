import type { NextRequest } from "next/server";
import { signIn } from "@/lib/server/auth";
import { backendFetch } from "@/lib/server/backend";
import { isSameOrigin } from "@/lib/server/csrf";
import { normalizeEmail, readStrings } from "@/lib/server/request";

const UNAVAILABLE = "The service is unavailable. Please try again later.";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get("origin"), request.nextUrl.origin)) {
    return Response.json({ detail: "Forbidden." }, { status: 403 });
  }

  const fields = await readStrings(request, [
    "email",
    "password",
    "full_name",
    "organization_name",
  ] as const);
  if (!fields) {
    return Response.json({ detail: "All fields are required." }, { status: 400 });
  }
  const email = normalizeEmail(fields.email);

  let upstream: Response;
  try {
    upstream = await backendFetch("/api/auth/register/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...fields, email }),
    });
  } catch {
    return Response.json({ detail: UNAVAILABLE }, { status: 502 });
  }

  if (upstream.status >= 500) return Response.json({ detail: UNAVAILABLE }, { status: 502 });
  if (!upstream.ok) {
    // Validation errors (400) and throttling (429) are meant for the user.
    const body: unknown = await upstream
      .json()
      .catch(() => ({ detail: "We could not create your account." }));
    return Response.json(body, { status: upstream.status });
  }

  const result = await signIn(email, fields.password);
  if (!result.ok) return Response.json({ detail: result.detail }, { status: result.status });
  return Response.json({ ok: true }, { status: 201 });
}