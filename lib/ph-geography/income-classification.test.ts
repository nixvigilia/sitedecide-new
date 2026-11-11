import { describe, expect, it } from "vitest";

import {
  describePhIncomeClassBracket,
  formatPhIncomeClassLabel,
  PH_LGU_INCOME_CLASSIFICATION,
} from "@/lib/ph-geography/income-classification";

describe("PH LGU income classification", () => {
  it("links the BLGF IRR the user provided", () => {
    expect(PH_LGU_INCOME_CLASSIFICATION.irrUrl).toContain("02.-IRR-of-RA-11964.pdf");
  });

  it("formats PSA class strings", () => {
    expect(formatPhIncomeClassLabel("2nd")).toBe("2nd class");
  });

  it("describes municipality brackets under RA 11964", () => {
    const text = describePhIncomeClassBracket("municipality", "1st");
    expect(text).toContain("200,000,000");
  });
});
