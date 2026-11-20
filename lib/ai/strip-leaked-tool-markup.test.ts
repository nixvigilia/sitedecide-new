import { describe, expect, it } from "vitest";

import { stripLeakedToolMarkup } from "@/lib/ai/strip-leaked-tool-markup";

const leaked = `Here is the walking area.

<｜DSML｜ invoke name="showOnMap">
<｜DSML｜ parameter name="isochrone" string="false">{"profile": "walking", "contoursMinutes": [5, 10, 15]}</｜DSML｜ parameter>
</｜DSML｜ invoke>
</｜DSML｜ calls>`;

describe("stripLeakedToolMarkup", () => {
  it("removes a full DSML tool dump and keeps the sentence", () => {
    expect(stripLeakedToolMarkup(leaked)).toBe("Here is the walking area.");
  });

  it("hides an unfinished dump while the reply is still streaming", () => {
    expect(stripLeakedToolMarkup('Walking areas.\n<｜DSML｜ invoke name="showOnMap">')).toBe(
      "Walking areas.",
    );
  });

  it("leaves ordinary text alone", () => {
    expect(stripLeakedToolMarkup("A 10 minute walk covers the nearby blocks.")).toBe(
      "A 10 minute walk covers the nearby blocks.",
    );
  });
});
