/**
 * Second layer against cross-site writes (cookies are also SameSite=Lax).
 * Browsers always send Origin on POST/DELETE; non-browser clients do not carry
 * our cookies anyway, so a missing header is allowed.
 */
export function isSameOrigin(origin: string | null, expected: string): boolean {
  return origin === null || origin === expected;
}