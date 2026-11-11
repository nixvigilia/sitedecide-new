# PSA PSGC staging (`Q3_2026`)

JSON tree: one file per province, city, municipality, submunicipality, or barangay, plus `regions.json` and `manifest.json`. This is the canonical PSGC source for `pnpm db:seed:ph`.

**Source:** [classification.psa.gov.ph](https://classification.psa.gov.ph). The Q3 2026 files were downloaded from the API at `/psgc/Q3_2026/` with `PSA_CLASSIFICATION_API_KEY`. That path lists endpoints and has no page.

## Commands

```bash
# Restore bulk JSON from Cloudflare R2 (see data/ph/README.md)
pnpm ph:data:pull

# Re-download (requires token in .env)
pnpm fetch:psgc

# Fix Manila barangay / submunicipality parent PSGCs after fetch (~12 min for barangays)
pnpm repair:psgc

# Parse and print counts (smoke test before seeding DB)
pnpm validate:ph-geography
```

## Database seed (when ready)

Point the seed script at this folder. You may also want to update `lib/ph-geography/release.ts` to match the publication you adopt.

```bash
pnpm db:seed:ph
# or: pnpm db:seed:ph -- --data-root data/ph/psgc/Q3_2026
```

Release id in the DB: `psa-psgc-q3-2026` (PSA API slug `Q3_2026`, publication as-of **2026-09-30**).

## `income_classification` (provinces & cities/municipalities)

PSA exposes `income_classification` (e.g. `1st`, `2nd`) on **provinces** and **cities/municipalities**, not on barangays. It is the **LGU income class** under DOF/BLGF (average annual regular income of the local government), **not** household income.

Official context and peso brackets: [docs/ph-lgu-income-classification.md](../../../../docs/ph-lgu-income-classification.md) — primary IRR: [BLGF IRR of RA 11964](https://blgf.gov.ph/wp-content/uploads/2024/12/02.-IRR-of-RA-11964.pdf).
