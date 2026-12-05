import type { NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/server/csrf";
import { clearTokens } from "@/lib/server/session";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get("origin"), request.nextUrl.origin)) {
    return Response.json({ detail: "Forbidden." }, { status: 403 });
  }
  // The API cannot revoke refresh tokens yet, so this only forgets them here.
  await clearTokens();
  return Response.json({ ok: true });
}