import { describe, expect, it } from "vitest";

import { emailLinkDestination, parseEmailLinkType } from "@/lib/auth/email-link";

describe("email link destination", () => {
  it("sends recovery links to the reset form", () => {
    expect(emailLinkDestination(parseEmailLinkType("recovery"), "/dashboard")).toBe("reset");
    expect(emailLinkDestination(null, "/reset-password")).toBe("reset");
  });

  it("sends confirmation links into the app", () => {
    expect(emailLinkDestination(parseEmailLinkType("email"), "/dashboard")).toBe("app");
    expect(emailLinkDestination(parseEmailLinkType("signup"), null)).toBe("app");
  });

  it("ignores an unknown link type", () => {
    expect(parseEmailLinkType("password")).toBeNull();
    expect(emailLinkDestination(null, "https://evil.example")).toBe("app");
  });
});
