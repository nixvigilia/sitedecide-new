-- Platform behavior for Prisma-owned PSA PSGC tables.
-- Apply after prisma/migrations that create ph_regions and related tables.
-- Does not create tables, columns, ordinary indexes, or constraints.

-- Public census geography is still server-only: the app reads through Prisma.
alter table public.ph_regions enable row level security;
alter table public.ph_provinces enable row level security;
alter table public.ph_city_municipalities enable row level security;
alter table public.ph_submunicipalities enable row level security;
alter table public.ph_barangays enable row level security;

alter table public.ph_regions force row level security;
alter table public.ph_provinces force row level security;
alter table public.ph_city_municipalities force row level security;
alter table public.ph_submunicipalities force row level security;
alter table public.ph_barangays force row level security;

revoke all on
  public.ph_regions,
  public.ph_provinces,
  public.ph_city_municipalities,
  public.ph_submunicipalities,
  public.ph_barangays
from anon, authenticated;
