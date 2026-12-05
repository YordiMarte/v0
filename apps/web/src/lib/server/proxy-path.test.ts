import { describe, expect, it } from "vitest";
import { backendPath, isAllowedPath } from "@/lib/server/proxy-path";

describe("isAllowedPath", () => {
  it("allows organization routes and the profile", () => {
    expect(isAllowedPath(["organizations", "abc", "documents"])).toBe(true);
    expect(isAllowedPath(["auth", "me"])).toBe(true);
  });

  it("blocks token and registration endpoints", () => {
    expect(isAllowedPath(["auth", "token"])).toBe(false);
    expect(isAllowedPath(["auth", "token", "refresh"])).toBe(false);
    expect(isAllowedPath(["auth", "register"])).toBe(false);
  });

  it("blocks everything else, including the admin", () => {
    expect(isAllowedPath(["admin"])).toBe(false);
    expect(isAllowedPath(["health"])).toBe(false);
    expect(isAllowedPath([])).toBe(false);
  });

  it("blocks traversal and malformed segments", () => {
    expect(isAllowedPath(["organizations", "..", "admin"])).toBe(false);
    expect(isAllowedPath(["organizations", "."])).toBe(false);
    expect(isAllowedPath(["organizations", ""])).toBe(false);
    expect(isAllowedPath(["organizations", "a/b"])).toBe(false);
    expect(isAllowedPath(["organizations", "a\\b"])).toBe(false);
  });
});

describe("backendPath", () => {
  it("adds the API prefix, the trailing slash and the query string", () => {
    expect(backendPath(["organizations", "x"], "?page=2")).toBe("/api/organizations/x/?page=2");
  });

  it("encodes each segment", () => {
    expect(backendPath(["organizations", "a b"], "")).toBe("/api/organizations/a%20b/");
  });
});