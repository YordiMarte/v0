import "server-only";

export const API_URL = process.env.API_URL ?? "http://localhost:8000";

export type Tokens = { access: string; refresh?: string };

export function backendFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API_URL}${path}`, { ...init, cache: "no-store" });
}

/** Exchange a refresh token for a new access token. Returns null if it is no longer valid. */
export async function refreshAccess(refresh: string): Promise<Tokens | null> {
  try {
    const response = await backendFetch("/api/auth/token/refresh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) return null;

    const data: unknown = await response.json();
    if (!data || typeof data !== "object") return null;
    const { access, refresh: rotated } = data as { access?: unknown; refresh?: unknown };
    if (typeof access !== "string") return null;
    return { access, refresh: typeof rotated === "string" ? rotated : undefined };
  } catch {
    return null;
  }
}