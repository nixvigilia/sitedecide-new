/**
 * PSA Philippine Standard Geographic Code (PSGC) publication in the database.
 * Content is loaded from {@link PH_GEOGRAPHY_DATA_DIR} via `pnpm db:seed:ph`.
 */
export const PH_GEOGRAPHY_RELEASE_ID = "psa-psgc-q3-2026";

/** End of calendar Q3 2026 — matches PSA’s `Q3_2026` API publication. */
export const PH_GEOGRAPHY_RELEASE = {
  id: PH_GEOGRAPHY_RELEASE_ID,
  asOf: new Date("2026-09-30T00:00:00.000Z"),
  /** Public site. `/psgc/Q3_2026/` is the API index and has no page. */
  sourceUrl: "https://classification.psa.gov.ph",
  publisher: "Philippine Statistics Authority",
} as const;
