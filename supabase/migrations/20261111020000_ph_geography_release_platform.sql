-- Platform behavior for the Prisma-owned ph_geography_releases table.
-- Apply after the Prisma migration that creates it.

alter table public.ph_geography_releases enable row level security;
alter table public.ph_geography_releases force row level security;

revoke all on public.ph_geography_releases from anon, authenticated;
