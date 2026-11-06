import { describe, expect, it } from "vitest";

import { isAiBudgetError } from "./is-budget-error";

describe("isAiBudgetError", () => {
  it("detects quota and billing phrases", () => {
    expect(isAiBudgetError(new Error("You exceeded your current quota, please check your plan and billing details."))).toBe(
      true,
    );
    expect(isAiBudgetError(new Error("402 Payment Required: insufficient balance"))).toBe(true);
  });

  it("ignores unrelated failures", () => {
    expect(isAiBudgetError(new Error("Invalid API key"))).toBe(false);
    expect(isAiBudgetError(new Error("429 Too Many Requests"))).toBe(false);
  });
});
