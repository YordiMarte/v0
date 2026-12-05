/** Read a JSON body and keep only the named fields, which must be non-empty strings. */
export async function readStrings<K extends string>(
  request: Request,
  keys: readonly K[],
): Promise<Record<K, string> | null> {
  let data: unknown;
  try {
    data = await request.json();
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;

  const record = data as Record<string, unknown>;
  const result = {} as Record<K, string>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value !== "string" || value === "") return null;
    result[key] = value;
  }
  return result;
}

/** The API stores emails in lowercase and its login is case-sensitive. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}