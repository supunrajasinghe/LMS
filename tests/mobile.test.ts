import { describe, expect, it } from "vitest";
import { formatMobile, normalizeSriLankaMobile } from "@/lib/auth/fields";

describe("normalizeSriLankaMobile", () => {
  it.each(["0771234567", "077 123 4567", "077-123-4567", "771234567", "94771234567", "+94 77 123 4567"])("accepts %s", (v) => {
    expect(normalizeSriLankaMobile(v)).toBe("+94771234567");
  });
  it.each(["0112345678", "0612345", "07712345678", "abc", "0791234567"])("rejects %s", (v) => {
    expect(normalizeSriLankaMobile(v)).toBeNull();
  });
  it("formats for display", () => expect(formatMobile("+94771234567")).toBe("077 123 4567"));
});
