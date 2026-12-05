import { describe, expect, it } from "vitest";
import { normalizeEmail, readStrings } from "@/lib/server/request";

function jsonRequest(body: string) {
  return new Request("http://localhost/x", { method: "POST", body });
}

describe("readStrings", () => {
  it("keeps only the requested fields", async () => {
    const result = await readStrings(
      jsonRequest(JSON.stringify({ email: "a@b.c", password: "pw", extra: "ignored" })),
      ["email", "password"] as const,
    );

    expect(result).toEqual({ email: "a@b.c", password: "pw" });
  });

  it("rejects missing, empty and non-string values", async () => {
    const keys = ["email", "password"] as const;

    expect(await readStrings(jsonRequest(JSON.stringify({ email: "a" })), keys)).toBeNull();
    expect(
      await readStrings(jsonRequest(JSON.stringify({ email: "a", password: "" })), keys),
    ).toBeNull();
    expect(
      await readStrings(jsonRequest(JSON.stringify({ email: "a", password: 5 })), keys),
    ).toBeNull();
  });

  it("rejects bodies that are not JSON objects", async () => {
    expect(await readStrings(jsonRequest("not json"), ["email"] as const)).toBeNull();
    expect(await readStrings(jsonRequest("[]"), ["email"] as const)).toBeNull();
  });
});

describe("normalizeEmail", () => {
  it("lowercases and trims", () => {
    expect(normalizeEmail("  Alice@Example.COM ")).toBe("alice@example.com");
  });
});