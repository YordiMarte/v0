/**
 * Which backend paths the browser may reach through the proxy.
 * A closed list: everything else (admin, token endpoints) stays unreachable.
 */
export function isAllowedPath(segments: string[]): boolean {
  if (segments.length === 0) return false;

  const unsafe = segments.some(
    (segment) =>
      segment === "" ||
      segment === "." ||
      segment === ".." ||
      segment.includes("/") ||
      segment.includes("\\"),
  );
  if (unsafe) return false;

  if (segments[0] === "organizations") return true;
  return segments.length === 2 && segments[0] === "auth" && segments[1] === "me";
}

/** Django routes end with a slash; Next strips it from the public URL. */
export function backendPath(segments: string[], search: string): string {
  return `/api/${segments.map(encodeURIComponent).join("/")}/${search}`;
}