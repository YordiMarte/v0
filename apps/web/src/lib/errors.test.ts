import { describe, expect, it } from "vitest";
import { ApiError, describeError, errorMessage } from "@/lib/errors";

describe("errorMessage", () => {
  it("prefers the detail field", () => {
    expect(errorMessage({ detail: "Not found." })).toBe("Not found.");
  });

  it("joins field errors into one sentence", () => {
    expect(
      errorMessage({ email: ["Taken."], password: ["Too short.", "Too common."] }),
    ).toBe("Taken. Too short. Too common.");
  });

  it("accepts a plain string", () => {
    expect(errorMessage("Plain text")).toBe("Plain text");
  });

  it("falls back for unknown shapes", () => {
    expect(errorMessage(null)).toBe("Something went wrong. Please try again.");
    expect(errorMessage({ count: 3 }, "Custom fallback")).toBe("Custom fallback");
  });
});

describe("describeError", () => {
  it("shows the message of API errors only", () => {
    expect(describeError(new ApiError(503, "Assistant unavailable"))).toBe(
      "Assistant unavailable",
    );
    expect(describeError(new Error("secret internal detail"))).toBe(
      "Something went wrong. Please try again.",
    );
  });
});