import { describe, expect, it } from "vitest";

import { redact, redactString } from "@/lib/logging/redact";

describe("redact", () => {
  it("drops secrets, prompts, and message payloads", () => {
    expect(
      redact({
        email: "person@example.com",
        password: "hunter2",
        authorization: "Bearer abc",
        parts: [{ type: "text", text: "private prompt" }],
        nested: { apiKey: "sk_live_secret", place: "Manila" },
      }),
    ).toEqual({
      email: "person@example.com",
      nested: { place: "Manila" },
    });
  });

  it("redacts bearer tokens and provider keys inside strings", () => {
    const value = redactString(
      "failed bearer secret-token and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature",
    );
    expect(value).not.toContain("secret-token");
    expect(value).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(value).toContain("[redacted]");
  });

  it("truncates long strings", () => {
    expect(redactString("a".repeat(600)).endsWith("…")).toBe(true);
    expect(redactString("a".repeat(600)).length).toBeLessThan(600);
  });
});
