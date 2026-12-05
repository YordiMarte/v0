import "server-only";

import { backendFetch } from "@/lib/server/backend";
import { saveTokens } from "@/lib/server/session";

export type SignInResult = { ok: true } | { ok: false; status: number; detail: string };

const UNAVAILABLE = "The service is unavailable. Please try again later.";

/** Log in against the API and store the tokens in httpOnly cookies. */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  let upstream: Response;
  try {
    upstream = await backendFetch("/api/auth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { ok: false, status: 502, detail: UNAVAILABLE };
  }

  // One message for any credential problem: do not reveal which part was wrong.
  if (upstream.status === 401) {
    return { ok: false, status: 401, detail: "Invalid email or password." };
  }
  if (upstream.status === 429) {
    return {
      ok: false,
      status: 429,
      detail: "Too many attempts. Please wait a minute and try again.",
    };
  }
  if (!upstream.ok) return { ok: false, status: 502, detail: UNAVAILABLE };

  const tokens: unknown = await upstream.json().catch(() => null);
  const { access, refresh } = (tokens ?? {}) as { access?: unknown; refresh?: unknown };
  if (typeof access !== "string" || typeof refresh !== "string") {
    return { ok: false, status: 502, detail: UNAVAILABLE };
  }

  await saveTokens({ access, refresh });
  return { ok: true };
}