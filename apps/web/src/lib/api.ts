import { ApiError, errorMessage } from "@/lib/errors";

type Options = {
  method?: "GET" | "POST" | "DELETE";
  json?: unknown;
  form?: FormData;
};

/** Call the backend through the same-origin proxy. Tokens stay in httpOnly cookies. */
export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form; // the browser sets the multipart boundary itself
  }

  let response: Response;
  try {
    response = await fetch(`/api/backend/${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection.");
  }

  if (response.status === 401) {
    window.location.assign("/login");
    throw new ApiError(401, "Your session has expired.");
  }

  const text = await response.text();
  let data: unknown;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) throw new ApiError(response.status, errorMessage(data));
  return data as T;
}