import type { NextRequest } from "next/server";
import { backendFetch, refreshAccess } from "@/lib/server/backend";
import { isSameOrigin } from "@/lib/server/csrf";
import { backendPath, isAllowedPath } from "@/lib/server/proxy-path";
import { clearTokens, readTokens, saveTokens } from "@/lib/server/session";

// Answers from a local model can take a while; the host must allow it.
export const maxDuration = 60;

type Context = { params: Promise<{ path: string[] }> };

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "x-content-type-options",
  "retry-after",
];

function passthrough(upstream: Response): Response {
  const headers = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

async function unauthorized(): Promise<Response> {
  await clearTokens();
  return Response.json({ detail: "Not authenticated." }, { status: 401 });
}

async function handle(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  if (!isAllowedPath(path)) return Response.json({ detail: "Not found." }, { status: 404 });

  if (
    request.method !== "GET" &&
    !isSameOrigin(request.headers.get("origin"), request.nextUrl.origin)
  ) {
    return Response.json({ detail: "Forbidden." }, { status: 403 });
  }

  const target = backendPath(path, request.nextUrl.search);
  // Buffered so the request can be replayed after refreshing the token.
  const body = request.method === "GET" ? undefined : await request.arrayBuffer();
  const contentType = request.headers.get("content-type");

  const session = await readTokens();
  let renewed = false;

  const renew = async (): Promise<boolean> => {
    if (renewed || !session.refresh) return false;
    renewed = true;
    const tokens = await refreshAccess(session.refresh);
    if (!tokens) return false;
    session.access = tokens.access;
    session.refresh = tokens.refresh ?? session.refresh;
    await saveTokens(tokens);
    return true;
  };

  const send = () =>
    backendFetch(target, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${session.access}`,
        ...(contentType ? { "Content-Type": contentType } : {}),
      },
      body,
    });

  try {
    if (!session.access && !(await renew())) return await unauthorized();

    let upstream = await send();
    if (upstream.status === 401) {
      if (!(await renew())) return await unauthorized();
      upstream = await send();
    }
    return passthrough(upstream);
  } catch (error) {
    console.error("Backend request failed", error);
    return Response.json(
      { detail: "The service is unavailable. Please try again later." },
      { status: 502 },
    );
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;