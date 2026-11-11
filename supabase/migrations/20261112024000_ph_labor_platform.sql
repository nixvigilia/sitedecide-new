-- Platform behavior for Prisma-owned PSA FIES and OWS tables.
-- Apply after prisma/migrations that create ph_family_incomes and related tables.
-- Does not create tables, columns, ordinary indexes, or constraints.

alter table public.ph_family_income_releases enable row level security;
alter table public.ph_family_incomes enable row level security;
alter table public.ph_labor_statistics_releases enable row level security;
alter table public.ph_regional_wages enable row level security;
alter table public.ph_industry_wages enable row level security;

alter table public.ph_family_income_releases force row level security;
alter table public.ph_family_incomes force row level security;
alter table public.ph_labor_statistics_releases force row level security;
alter table public.ph_regional_wages force row level security;
alter table public.ph_industry_wages force row level security;

revoke all on
  public.ph_family_income_releases,
  public.ph_family_incomes,
  public.ph_labor_statistics_releases,
  public.ph_regional_wages,
  public.ph_industry_wages
from anon, authenticated;
