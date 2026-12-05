export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const FALLBACK = "Something went wrong. Please try again.";

/** Turn a DRF error body into one readable sentence. */
export function errorMessage(body: unknown, fallback = FALLBACK): string {
  if (typeof body === "string" && body.trim()) return body;

  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;

    const messages = Object.values(record).flatMap((value) => {
      if (typeof value === "string") return [value];
      if (Array.isArray(value)) {
        return value.filter((item): item is string => typeof item === "string");
      }
      return [];
    });
    if (messages.length > 0) return messages.join(" ");
  }
  return fallback;
}

export function describeError(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK;
}