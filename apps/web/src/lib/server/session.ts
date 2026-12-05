import "server-only";

import { cookies } from "next/headers";
import type { Tokens } from "@/lib/server/backend";

export const ACCESS_COOKIE = "v0_access";
export const REFRESH_COOKIE = "v0_refresh";

// Match the API's token lifetimes (15 minutes and 7 days).
const ACCESS_MAX_AGE = 60 * 15;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;

const base = {
  httpOnly: true, // not readable from JavaScript: an XSS cannot steal the tokens
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function readTokens(): Promise<{ access?: string; refresh?: string }> {
  const store = await cookies();
  return {
    access: store.get(ACCESS_COOKIE)?.value,
    refresh: store.get(REFRESH_COOKIE)?.value,
  };
}

export async function saveTokens({ access, refresh }: Tokens): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_COOKIE, access, { ...base, maxAge: ACCESS_MAX_AGE });
  if (refresh) store.set(REFRESH_COOKIE, refresh, { ...base, maxAge: REFRESH_MAX_AGE });
}

export async function clearTokens(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}