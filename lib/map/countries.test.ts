import { describe, expect, it } from "vitest";

import { COUNTRY_LABELS_EN } from "@/lib/map/country-labels.en";
import { ISO_COUNTRY_CODES } from "@/lib/map/countries";

describe("COUNTRY_LABELS_EN", () => {
  it("includes a label for every supported country code", () => {
    for (const code of ISO_COUNTRY_CODES) {
      expect(COUNTRY_LABELS_EN[code], code).toBeTruthy();
    }
  });
});
