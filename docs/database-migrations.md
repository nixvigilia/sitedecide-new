# Database Migrations Playbook

Companion to `.cursor/rules/database-ownership.mdc`. Read this before database or migration work.

This project uses one Supabase-hosted PostgreSQL database with two independent migration tracks:

- **Prisma migrations** own the application schema.
- **Supabase SQL migrations** own Supabase and PostgreSQL platform behavior.

Never define or manage the same database object in both migration tracks.

---

## Ownership cheat sheet

| Database feature                            | Owner        | Edit location               |
| ------------------------------------------- | ------------ | --------------------------- |
| Application tables and columns              | Prisma       | `prisma/schema.prisma`      |
| Foreign keys and relations                  | Prisma       | `prisma/schema.prisma`      |
| Prisma-supported enums                      | Prisma       | `prisma/schema.prisma`      |
| Ordinary indexes and unique constraints     | Prisma       | `prisma/schema.prisma`      |
| Row Level Security enablement               | Supabase SQL | `supabase/migrations/*.sql` |
| RLS policies                                | Supabase SQL | `supabase/migrations/*.sql` |
| PostgreSQL functions and procedures         | Supabase SQL | `supabase/migrations/*.sql` |
| Database triggers                           | Supabase SQL | `supabase/migrations/*.sql` |
| `auth.users` triggers and integrations      | Supabase SQL | `supabase/migrations/*.sql` |
| Storage buckets and storage policies        | Supabase SQL | `supabase/migrations/*.sql` |
| Database roles and grants                   | Supabase SQL | `supabase/migrations/*.sql` |
| Supabase/PostgreSQL extensions              | Supabase SQL | `supabase/migrations/*.sql` |
| Specialized indexes Prisma cannot represent | Supabase SQL | `supabase/migrations/*.sql` |

Examples of specialized indexes include:

- partial indexes;
- expression indexes;
- extension-specific indexes;
- custom operator-class indexes;
- vector indexes such as HNSW or IVFFlat when Prisma cannot safely represent them.

Ordinary application indexes remain owned by Prisma.

---

## Migration tracks

| Tool         | Migration directory    | Apply command      |
| ------------ | ---------------------- | ------------------ |
| Prisma       | `prisma/migrations/`   | `pnpm db:deploy`   |
| Supabase CLI | `supabase/migrations/` | `supabase db push` |

Migration histories are independent:

- Prisma: `_prisma_migrations`
- Supabase: `supabase_migrations.schema_migrations`

A migration being applied in one history does not mean the corresponding migration from the other track has been applied.

---

## Core ownership rules

### 1. Prisma owns application schema

Application schema changes belong in Prisma.

Use Prisma for:

- creating application tables;
- adding, removing, or renaming application columns;
- changing application column types;
- creating foreign keys and relations;
- creating Prisma-supported enums;
- creating ordinary indexes;
- creating unique constraints;
- creating ordinary application-level constraints supported by Prisma.

Do not add Prisma-owned application schema DDL to Supabase migrations.

### 2. Supabase SQL owns platform behavior

Supabase SQL migrations own database behavior around the Prisma-managed schema.

Use Supabase SQL for:

- enabling or forcing RLS;
- creating RLS policies;
- grants and role privileges;
- PostgreSQL functions;
- stored procedures;
- triggers;
- `auth.users` integrations;
- Storage buckets;
- Storage policies;
- PostgreSQL extensions;
- Supabase-specific database configuration;
- specialized PostgreSQL indexes Prisma cannot represent.

Supabase SQL may reference Prisma-owned tables, but it must not recreate or structurally redefine them.

---

## Allowed and forbidden `ALTER TABLE` usage

Supabase SQL migrations may use `ALTER TABLE` only for PostgreSQL platform behavior.

### Allowed in Supabase migrations

```sql
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.patients FORCE ROW LEVEL SECURITY;

ALTER TABLE public.patients ENABLE TRIGGER patient_audit_trigger;

ALTER TABLE public.patients DISABLE TRIGGER patient_audit_trigger;
```

### Forbidden in Supabase migrations

```sql
ALTER TABLE public.patients
ADD COLUMN clinic_id uuid;

ALTER TABLE public.patients
DROP COLUMN phone;

ALTER TABLE public.patients
ALTER COLUMN email TYPE text;

ALTER TABLE public.patients
ADD CONSTRAINT patients_clinic_id_fkey
FOREIGN KEY (clinic_id)
REFERENCES public.clinics(id);
```

Application columns, data types, foreign keys, ordinary constraints, and Prisma-supported indexes belong to Prisma.

Do not interpret this as a blanket prohibition against all `ALTER TABLE` statements. RLS and platform-related `ALTER TABLE` operations are allowed.

---

## Required ownership check before migrations

Before adding any Prisma or Supabase migration:

1. Search the object name in `prisma/schema.prisma`.
2. Search existing files under `prisma/migrations/`.
3. Search existing files under `supabase/migrations/`.
4. Determine which migration track owns the object.
5. Modify or extend the correct owner instead of recreating the object elsewhere.

Before adding a Supabase migration, verify whether the referenced table, column, constraint, enum, or index already exists through Prisma.

When a table already exists through Prisma, a Supabase migration may add only platform behavior such as:

- RLS;
- policies;
- grants;
- triggers;
- functions;
- specialized indexes Prisma cannot represent.

It must not recreate the table, columns, constraints, relations, or Prisma-owned indexes.

---

## Canonical Supabase migration directory

All Supabase SQL migrations must be created under:

```text
supabase/migrations/
```

Do not create Supabase migrations under another directory unless the repository configuration explicitly declares a different canonical path.

Before creating a migration, inspect the repository and use the directory already configured for:

```bash
supabase db push
```

Do not mix paths such as:

```text
supabase/migrations/
web/supabase/migrations/
```

Use one canonical path only.

---

## Migration immutability

Do not delete, rename, reorder, or rewrite an applied Prisma or Supabase migration.

After a migration has been applied to any shared environment:

- treat it as immutable;
- add a new corrective migration instead;
- do not edit it to change history;
- do not remove it merely because the desired implementation changed.

This applies to:

- production;
- staging;
- shared development databases;
- any linked Supabase project.

Local-only migrations that have never been shared or applied remotely may be recreated only after verifying they are not recorded anywhere else.

---

## Migration repair rules

Use migration repair commands only after verifying both:

1. the actual database state;
2. the migration history table.

Do not use migration repair merely to suppress an error.

To mark a Supabase migration as applied:

```bash
supabase migration repair 20260607120000 --status applied
```

Use this only when the database already contains the exact expected objects and only the migration history is missing.

To mark an incorrectly recorded migration as reverted:

```bash
supabase migration repair 20260607120000 --status reverted
```

After repair, inspect the migration plan before running:

```bash
supabase db push
```

Never bulk-revert production or staging migration history without individually verifying every affected migration.

Prefer a new corrective migration over migration-history repair whenever possible.

---

## `supabase db pull`

Do not run:

```bash
supabase db pull
```

as part of the normal development or migration-generation workflow.

It may generate application schema DDL that conflicts with Prisma ownership.

It may be used only for deliberate inspection or troubleshooting of the current database schema.

When used:

- treat the output as diagnostic information;
- do not commit generated application schema DDL without review;
- do not allow it to redefine Prisma-owned tables, columns, enums, constraints, or indexes;
- manually reconcile findings with the correct migration owner;
- do not replace `prisma/schema.prisma` with pulled Supabase schema output.

---

## Prisma, RLS, and authorization

Prisma does not bypass RLS merely because it is Prisma or because it runs server-side.

RLS behavior depends on the PostgreSQL role and execution context used by `DATABASE_URL`.

PostgreSQL superusers, roles with `BYPASSRLS`, and normally table owners may bypass RLS. `FORCE ROW LEVEL SECURITY` changes table-owner behavior, but privileged roles may still bypass RLS.

For this project, assume the Prisma server connection is privileged and may bypass RLS.

Therefore:

- never rely on RLS as the only authorization layer for Prisma queries;
- enforce user authorization in server-side application code;
- enforce tenant, clinic, organization, and branch boundaries in every relevant Prisma query;
- never expose `DATABASE_URL` to client-side code;
- never send privileged database credentials to the browser;
- never assume a server-side Prisma query is automatically tenant-safe;
- review `SECURITY DEFINER` functions carefully because they execute using the function owner’s privileges.

Example tenant-safe query:

```ts
const patient = await prisma.patient.findFirst({
  where: {
    id: patientId,
    clinicId: authorizedClinicId,
  },
});
```

Avoid querying by record ID alone when the record belongs to a tenant or clinic.

Unsafe example:

```ts
const patient = await prisma.patient.findUnique({
  where: {
    id: patientId,
  },
});
```

The unsafe version may allow cross-tenant access when authorization is not checked elsewhere.

---

## Supabase client usage

The browser Supabase client is limited to:

- Supabase Auth;
- Supabase Storage;
- explicitly approved Realtime subscriptions;
- explicitly approved RPC calls;
- explicitly approved PostgREST operations protected by reviewed RLS policies.

Do not use the browser Supabase client for unrestricted `public` schema CRUD.

Do not assume that an RLS policy exists merely because a table is in the `public` schema.

Every browser-accessible table must have:

- RLS enabled;
- explicit policies;
- reviewed role grants;
- verified tenant boundaries;
- tests for unauthorized access.

---

## Privileged credentials

Never expose any of the following to browser code:

- `DATABASE_URL`;
- direct database passwords;
- Supabase service-role keys;
- secrets used by privileged workers;
- migration credentials;
- administrative PostgreSQL connection strings.

The Supabase service-role key must only be used in trusted server-side code.

Do not prefix privileged environment variables with:

```text
NEXT_PUBLIC_
```

---

## New tables and temporary exposure

A newly created Prisma table may exist briefly before its Supabase RLS migration is applied.

For any table intended for browser, PostgREST, Realtime, or Supabase client access:

1. Create the table through Prisma.
2. Apply the dependent Supabase migration immediately afterward.
3. Enable RLS before introducing browser-facing access.
4. Add explicit policies before allowing client-side queries.
5. Review grants for `anon` and `authenticated`.
6. Deploy application code only after both migration tracks succeed.

Do not create browser access to a table before its RLS configuration and policies are applied.

Server-only tables should not be exposed to `anon` or `authenticated` roles unless explicitly required.

Do not add broad grants as a temporary workaround.

---

## Production deployment order

Production database migrations should run through a controlled CI/CD migration job.

Preferred order:

1. Apply Prisma schema migrations:

```bash
pnpm db:deploy
```

2. Apply Supabase platform migrations immediately afterward:

```bash
supabase db push
```

3. Verify both migration tracks succeeded.

4. Deploy application code that depends on the new schema.

Do not deploy application code that requires a new table, column, function, trigger, policy, or grant before both migration tracks complete successfully.

Never run production migrations from Vercel preview deployments.

Avoid running production migrations as an uncontrolled side effect of every application build.

For zero-downtime changes, use backward-compatible expand-and-contract migrations.

Example:

1. Add the new nullable column.
2. Deploy code that supports both old and new structures.
3. Backfill data.
4. Switch reads and writes to the new structure.
5. Remove the old structure in a later migration.

---

## Prisma and Supabase migration dependency

When a feature needs both migration tracks:

1. Update `prisma/schema.prisma`.
2. Generate the Prisma migration.
3. Review the generated Prisma SQL.
4. Add the dependent Supabase migration.
5. Apply Prisma first.
6. Apply Supabase SQL second.
7. Verify RLS, grants, triggers, functions, and specialized indexes.
8. Deploy dependent application code afterward.

Example:

```text
Prisma migration:
- creates public.patients
- adds clinic_id
- adds foreign key
- adds ordinary indexes

Supabase migration:
- enables RLS
- creates tenant policies
- adds audit trigger
- grants approved access
```

Do not reverse this order when the Supabase migration references a Prisma-owned table.

---

## Local development

Prisma application tables must exist before Supabase migrations reference them.

| Task                                      | Command                 |
| ----------------------------------------- | ----------------------- |
| Create a Prisma migration                 | `pnpm db:migrate`       |
| Apply Prisma migrations                   | `pnpm db:deploy`        |
| Apply Supabase platform migrations        | `pnpm db:supabase:sync` |
| Reset the complete local database         | `pnpm db:reset`         |
| Reapply Supabase SQL after a Prisma reset | `pnpm db:supabase:sync` |

For a feature that needs both migration tracks:

```bash
pnpm db:migrate
pnpm db:supabase:sync
```

Review both generated and handwritten SQL before considering the feature complete.

---

## Supabase reset warning

Do not run:

```bash
supabase db reset
```

directly unless the project reset script explicitly coordinates Prisma first.

A normal Supabase reset applies Supabase migrations to an empty database.

Supabase migrations that reference Prisma-owned application tables may fail because those tables do not exist yet.

Use the project-owned reset command:

```bash
pnpm db:reset
```

The project reset command must perform the following in order:

1. reset or recreate the local database;
2. apply Prisma migrations;
3. reconcile local Supabase migration history;
4. apply Supabase SQL migrations;
5. run optional seed data;
6. verify expected functions, triggers, policies, and grants.

Do not reuse this local reset behavior against staging or production.

---

## Prisma reset and stale Supabase history

After:

```bash
prisma migrate reset
```

Supabase migration history may still show platform migrations as applied even when their functions, policies, or triggers were removed.

Use the project-owned synchronization command:

```bash
pnpm db:supabase:sync
```

This command may:

- inspect local Supabase migration history;
- clear or repair local migration records;
- run `supabase db push --local`;
- reapply Supabase platform migrations.

This behavior must be restricted to local development.

Do not automatically clear, rewrite, or repair Supabase migration history in staging or production.

---

## Baseline existing environments

If an environment already contains the expected database objects but migration history is missing, baseline migration history only after verifying the real schema.

Before marking a migration as applied:

1. inspect the table, function, policy, trigger, grant, or extension;
2. confirm its definition matches the migration;
3. confirm no partial or older version exists;
4. verify the environment;
5. document why the baseline is necessary.

Then use:

```bash
supabase migration repair <version> --status applied
```

Do not mark migrations as applied merely to make `supabase db push` succeed.

---

## Specialized index exception

Supabase SQL may create an index only when Prisma cannot safely represent the required PostgreSQL index.

Examples include:

```sql
CREATE INDEX document_embedding_hnsw_idx
ON public.documents
USING hnsw (embedding vector_cosine_ops);
```

```sql
CREATE INDEX active_patient_email_idx
ON public.patients (email)
WHERE deleted_at IS NULL;
```

When using this exception:

- document why Prisma cannot own the index;
- use a unique and descriptive index name;
- search both migration tracks first;
- do not recreate an existing Prisma index;
- do not create both an ordinary Prisma index and an equivalent raw SQL index;
- keep the specialized index owned by Supabase SQL for all future changes.

---

## Functions and triggers

PostgreSQL functions and triggers belong to Supabase SQL migrations.

When creating functions:

- use explicit schemas;
- avoid relying on `search_path`;
- define the intended security model;
- review whether `SECURITY DEFINER` is necessary;
- restrict execution privileges;
- revoke broad public execution where appropriate;
- make functions idempotent only when safe;
- qualify referenced tables with schema names.

Example:

```sql
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
```

When creating triggers:

- reference an existing Prisma-owned table;
- use a descriptive trigger name;
- avoid duplicating existing Prisma or Supabase behavior;
- add a new migration to change an applied trigger.

---

## RLS policy rules

Every RLS policy must clearly define:

- target table;
- database role;
- operation;
- tenant or ownership boundary;
- `USING` condition;
- `WITH CHECK` condition when required.

Do not create broad policies such as:

```sql
USING (true)
```

unless public access is intentional and documented.

For write operations, review both:

```sql
USING (...)
```

and:

```sql
WITH CHECK (...)
```

Do not assume a `SELECT` policy also protects `INSERT`, `UPDATE`, or `DELETE`.

Test policies using the actual `anon` and `authenticated` execution roles.

---

## Storage ownership

Supabase Storage configuration belongs to Supabase SQL migrations.

This includes:

- bucket creation;
- bucket updates;
- Storage policies;
- access grants;
- file ownership rules;
- tenant path restrictions.

Do not model Supabase internal Storage tables in Prisma.

Application metadata that references a stored file may remain in Prisma-owned tables.

Example:

```text
Prisma owns:
- patient_documents
- file_path
- uploaded_by
- clinic_id

Supabase owns:
- storage bucket
- storage.objects policies
- bucket access rules
```

---

## Auth integration ownership

Supabase Auth objects and integrations belong to Supabase SQL.

This includes:

- triggers on `auth.users`;
- functions that synchronize auth users to application profiles;
- auth-related grants;
- auth hooks supported through PostgreSQL.

Prisma may own the corresponding application profile table, but must not own or migrate `auth.users`.

Example:

```text
Prisma owns:
- public.users
- public.profiles
- public.clinic_memberships

Supabase SQL owns:
- trigger on auth.users
- function that inserts into public.users
- RLS policies for public.users
```

The Prisma migration that creates the destination application table must run before the Supabase trigger migration.

---

## No duplicated schema declarations

Do not create the same object in both tracks, even when using defensive SQL such as:

```sql
CREATE TABLE IF NOT EXISTS ...
```

`IF NOT EXISTS` does not make duplicated ownership acceptable.

Do not use defensive DDL to hide migration-order or ownership mistakes.

Examples of prohibited duplication:

- Prisma creates a table and Supabase SQL also uses `CREATE TABLE IF NOT EXISTS`;
- Prisma defines an enum and Supabase SQL also creates the enum;
- Prisma defines an ordinary index and Supabase SQL creates an equivalent index;
- both tracks define the same foreign key;
- both tracks rename or drop the same column.

Each database object must have one clear owner.

---

## Never silently change migration strategy

Do not switch this project to any of the following without explicit approval:

- Supabase-only schema migrations;
- Prisma-only migrations for RLS and platform behavior;
- direct production schema changes;
- `prisma db push` as the production migration strategy;
- automatic `supabase db pull` synchronization;
- destructive migration-history resets;
- schema creation at application startup.

Follow the existing two-track ownership model.

---

## Before completing database work

Verify all of the following:

- Every database object has exactly one owner.
- Prisma owns application tables, columns, relations, and ordinary indexes.
- Supabase SQL owns RLS, policies, functions, triggers, grants, Storage, and extensions.
- Prisma migrations apply successfully first.
- Supabase migrations apply successfully second.
- No applied migration was edited or deleted.
- New browser-accessible tables have RLS enabled.
- Required policies and grants exist.
- `USING` and `WITH CHECK` conditions are correct.
- Prisma queries enforce tenant and clinic authorization.
- No privileged credential reaches browser code.
- No schema object was duplicated across migration tracks.
- Preview deployments cannot run production migrations.
- Local reset works from an empty database.
- Migration repair was not used merely to hide an error.
- Dependent application code is deployed only after both migration tracks succeed.
