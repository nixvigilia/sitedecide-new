# Philippine family income and wages

Stored PSA tables the location adviser can cite for a Philippine pin. They are not fetched from psa.gov.ph during chat.

## What is loaded

| Table | Release | What it measures | Geography |
| --- | --- | --- | --- |
| Family Income and Expenditure Survey (FIES) Table 1 | 2021, 2023, and 2025 preliminary | Average annual family income, average annual family expenditure, and family count | Region, province, or highly urbanized city. The narrowest match that has a 2023 row is used. |
| Occupational Wages Survey, regional pay | August 2024 | Average monthly basic pay, allowance, and wage rate of time-rated full-time workers | Region. Negros Island Region is not in this survey. |
| Occupational Wages Survey, industry pay | August 2024 | The same pay measures for a major industry | Philippines. Attached only when the business category maps to an industry (for example a café to accommodation and food service). |

Seeding reads CSV/JSON under `data/ph/psa/` (or R2); at runtime the adviser loads **`ph_*` tables via Prisma only**. Publisher and landing page: Philippine Statistics Authority, [OpenSTAT](https://openstat.psa.gov.ph/).

## What these figures are not

- Not barangay income, and not the number of people inside a walking or driving area.
- Not customer demand or proof that a higher number means a better site.
- Not the LGU income class. That class is local-government revenue and is documented in [ph-lgu-income-classification.md](ph-lgu-income-classification.md).
- 2025 FIES figures are preliminary.

Maguindanao is skipped: the 2023 FIES table still uses one province, while the Q3 2026 PSGC splits it into Maguindanao del Norte and Maguindanao del Sur. A pin in either province uses the BARMM regional FIES row instead.

## How the adviser gets them

`researchDemographics` merges these rows from the database for a Philippine pin, together with barangay population and LGU class (`ph_barangays` with coordinates from `pnpm seed:ph:coordinates`; no `data/ph` reads in production). The model does not query Postgres. Web search is only for indicators the tables do not cover (age, poverty, unemployment, and similar). Those searches are not limited to `site:psa.gov.ph`.

Load after PSGC geography exists:

```bash
pnpm db:migrate
pnpm db:supabase:sync
pnpm db:seed:labor
```

`pnpm db:seed:ph` reseeds labor statistics afterward, because replacing regions removes regional wage rows. `pnpm db:reset` runs both.
