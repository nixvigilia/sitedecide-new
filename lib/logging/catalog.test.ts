import { describe, expect, it } from "vitest";

import { authFailureFromCount, securitySeverity } from "@/lib/logging/catalog";

describe("security classification", () => {
  it("keeps a single authentication failure at low severity", () => {
    expect(securitySeverity("auth.failure")).toBe("low");
    expect(authFailureFromCount(0)).toEqual({
      classification: "auth.failure",
      severity: "low",
    });
    expect(authFailureFromCount(3)).toEqual({
      classification: "auth.failure",
      severity: "low",
    });
  });

  it("promotes the fifth authentication failure", () => {
    expect(authFailureFromCount(4)).toEqual({
      classification: "auth.failure.repeated",
      severity: "medium",
    });
  });

  it("reserves critical severity for privilege escalation", () => {
    expect(securitySeverity("authz.privilege_escalation")).toBe("critical");
    expect(securitySeverity("input.invalid")).toBe("low");
    expect(securitySeverity("session.anomaly")).toBe("high");
  });
});
