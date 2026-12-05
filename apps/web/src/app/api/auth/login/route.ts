import type { NextRequest } from "next/server";
import { signIn } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/csrf";
import { normalizeEmail, readStrings } from "@/lib/server/request";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get("origin"), request.nextUrl.origin)) {
    return Response.json({ detail: "Forbidden." }, { status: 403 });
  }

  const fields = await readStrings(request, ["email", "password"] as const);
  if (!fields) {
    return Response.json({ detail: "Email and password are required." }, { status: 400 });
  }

  const result = await signIn(normalizeEmail(fields.email), fields.password);
  if (!result.ok) return Response.json({ detail: result.detail }, { status: result.status });
  return Response.json({ ok: true });
}