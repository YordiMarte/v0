import { describe, expect, it } from "vitest";
import { isSameOrigin } from "@/lib/server/csrf";

describe("isSameOrigin", () => {
  const expected = "https://app.example.com";

  it("accepts the same origin", () => {
    expect(isSameOrigin(expected, expected)).toBe(true);
  });

  it("accepts requests without an Origin header", () => {
    expect(isSameOrigin(null, expected)).toBe(true);
  });

  it("rejects other origins, including the opaque one", () => {
    expect(isSameOrigin("https://evil.example.com", expected)).toBe(false);
    expect(isSameOrigin("null", expected)).toBe(false);
  });
});