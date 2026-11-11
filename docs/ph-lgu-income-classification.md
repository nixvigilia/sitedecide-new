# Philippine LGU income class (1st, 2nd, …)

## What it is

**Income class** on PSA PSGC is the **Department of Finance (DOF) / Bureau of Local Government Finance (BLGF)** grade of a **province, city, or municipality** based on **average annual regular income** — money the LGU actually collects and reports, including shares such as the National Tax Allotment (NTA), not household earnings.

It is **not**:

- Median or average **household income**
- Poverty incidence
- A measure of **customer purchasing power**

Barangays **do not** have an income class on PSGC. Submunicipalities (e.g. Manila districts) typically have an empty `income_classification`.

## Legitimate sources (use these in citations)

| Document | Role | URL |
| -------- | ---- | --- |
| **IRR of RA 11964** | Implementing rules (definitions, effectivity, linkage to DO schedules) | [02.-IRR-of-RA-11964.pdf](https://blgf.gov.ph/wp-content/uploads/2024/12/02.-IRR-of-RA-11964.pdf) |
| **Republic Act No. 11964** | Law: automatic classification, income definitions, class brackets (Sec. 4) | [Supreme Court e-Library](https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/96834) |
| **BLGF MC No. 020-2024** | DOF rules: computing annual regular income, first general reclassification schedules | [04.-BLGF-MC-No.-020.2024.pdf](https://blgf.gov.ph/wp-content/uploads/2024/12/04.-BLGF-MC-No.-020.2024.pdf) |
| **BLGF per-LGU data** | Certified / consolidated LGU income classification | [rpis.blgf.gov.ph/data/income-classification](https://rpis.blgf.gov.ph/data/income-classification) |
| **PSA Classification API / PSGC** | Geography release that **includes** `income_classification` on provinces and cities/municipalities | [classification.psa.gov.ph](https://classification.psa.gov.ph) |

In this repo, seeded values come from **PSA PSGC Q3_2026** (`ph_provinces.income_classification`, `ph_city_municipalities.income_classification`). They are written by **`pnpm db:seed:ph`** — we do **not** maintain a separate BLGF scrape table; PSA’s field tracks the DOF-certified class for each LGU. Treat BLGF as the **certifying** authority for what the class *means*; treat PSA as the **geography** carrier bundled with population.

Bundled PH demographics (`fetchPhBarangayDemographics`) loads city/municipality and province class from the DB when the barangay PSGC matches a seeded row.

## Definitions (RA 11964)

- **Annual regular income** — LGU revenues and fees actually realized on a cash basis from regular sources (including NTA and certain lawful shares), excluding one-off grants, loans, asset sales, etc., per the law and DOF statement-of-receipts rules.
- **Average annual regular income** — Sum of annual regular income over **three fiscal years** before a general reclassification, divided by three.
- **Reclassification** — Automatic under RA 11964; first schedule effective **1 January 2025** per IRR Rule 111.

## Income ranges (RA 11964 §4)

Amounts are **average annual regular income** (PHP). Cities and municipalities use **different** thresholds.

### Provinces (5 classes)

| Class | Average annual regular income |
| ----- | ----------------------------- |
| 1st | ₱1,500,000,000 or more |
| 2nd | ₱900,000,000 or more but less than ₱1,500,000,000 |
| 3rd | ₱700,000,000 or more but less than ₱900,000,000 |
| 4th | ₱500,000,000 or more but less than ₱700,000,000 |
| 5th | Less than ₱500,000,000 |

### Cities (5 classes)

| Class | Average annual regular income |
| ----- | ----------------------------- |
| 1st | ₱1,300,000,000 or more |
| 2nd | ₱1,000,000,000 or more but less than ₱1,300,000,000 |
| 3rd | ₱800,000,000 or more but less than ₱1,000,000,000 |
| 4th | ₱500,000,000 or more but less than ₱800,000,000 |
| 5th | Less than ₱500,000,000 |

### Municipalities (5 classes)

| Class | Average annual regular income |
| ----- | ----------------------------- |
| 1st | ₱200,000,000 or more |
| 2nd | ₱160,000,000 or more but less than ₱200,000,000 |
| 3rd | ₱130,000,000 or more but less than ₱160,000,000 |
| 4th | ₱90,000,000 or more but less than ₱130,000,000 |
| 5th | Less than ₱90,000,000 |

PSA JSON/API usually stores the class as **`1st`**, **`2nd`**, … (not the peso band).

## Database

```sql
-- Income class for the city/municipality that contains a barangay
SELECT
  b.psgc AS barangay_psgc,
  b.name AS barangay_name,
  cm.name AS city_municipality,
  cm.kind,
  cm.income_classification
FROM ph_barangays b
JOIN ph_city_municipalities cm ON cm.psgc = b.city_municipality_psgc
WHERE b.psgc = '0421101001'; -- example

-- Province class
SELECT p.name, p.income_classification
FROM ph_provinces p
WHERE p.psgc = '0421000000';
```

## Code

- Brackets and agent-safe wording: `lib/ph-geography/income-classification.ts`
- PSGC seed: `scripts/seed-ph-geography.ts`, data under `data/ph/psgc/Q3_2026/`
