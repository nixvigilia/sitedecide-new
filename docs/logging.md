# Logging, audit, and security monitoring

SiteDecide keeps three append-only records in Postgres and a JSON line on stdout for every event. Stdout is the hook for a future log drain. The admin UI reads the database. There is no separate SIEM product.

## Streams

| Stream | Table | What is stored |
| --- | --- | --- |
| Audit | `audit_logs` | Successful user and admin actions |
| Security | `security_events` | Auth failures, forbidden access, rate limits, invalid input |
| Application | `app_logs` | `warn`, `error`, and `fatal` only |

`debug` and `info` application logs are written to stdout and are not inserted. That keeps chat traffic out of Postgres.

Logging failures are caught. They do not change the user-facing response. The user still sees the fixed copy from `lib/security/public-error.ts`. Stack traces are stored for administrators and are not returned to the browser.

## Call sites

Use `recordAudit`, `recordSecurity`, and `recordApp` from `lib/logging/record.ts`. Do not insert log rows from actions, pages, or tools.

Request correlation uses `x-request-id`, set by `lib/supabase/proxy.ts` on dashboard, auth, chat API, and admin routes. The logger also reads the first `x-forwarded-for` hop and a truncated user agent when those headers exist.

## Audit actions

- `auth.sign_in`, `auth.sign_up`, `auth.sign_out`, `auth.oauth.google`
- `chat.created`, `chat.deleted`, `chat.map_session.update`, `chat.vote`, `chat.message.completed`
- `analysis.created`, `analysis.deleted`
- `account.preference.update`
- `admin.role.grant`, `admin.role.revoke`, `admin.logs.purge`
- `data.export` is reserved. The product has no export action yet, so nothing emits it.

Audit metadata never includes message text, prompts, or map payloads. A completed chat turn stores the chat id and message id.

## Security classifications

| Classification | Severity | When |
| --- | --- | --- |
| `auth.failure` | low | One failed password sign-in or sign-up |
| `auth.failure.repeated` | medium | Fifth failure for the same email or IP within 15 minutes |
| `auth.oauth.failure` | low | Google sign-in could not start |
| `auth.oauth.invalid_code` | low | Auth callback code exchange failed |
| `authz.forbidden` | medium | Signed-in non-admin opened monitoring |
| `authz.cross_user` | high | Chat id exists and belongs to someone else |
| `authz.privilege_escalation` | critical | Non-admin invoked an administrator mutation |
| `rate_limit.exceeded` | medium | Chat hourly message cap |
| `input.invalid` | low | Oversized, malformed, or rejected chat body |
| `session.anomaly` | high | Reserved. No session history is stored yet, so nothing emits it |

A logged-out `401` from `/api/chat` is not recorded. A single invalid form field is not treated as an attack. Missing deletes stay ordinary not-found results and do not probe whether another user owns the id.

## Application services

`ai.tool` covers Mapbox geocoding, category search, and DeepSeek web search failures inside tools. `mapbox` covers the map server actions. `llm` is the chat stream. `chat.title` is title generation. `resend` is the launch notify email. `request` is an unhandled request error from `instrumentation.ts`. `admin` is an administrator maintenance failure.

Google Places is not integrated. OpenAI and NeuralWatt failures are recorded as `llm` with the provider name only.

## Redaction

Keys for passwords, tokens, cookies, authorization headers, API keys, database URLs, prompts, message parts, and stacks are removed from metadata. Bearer tokens and common provider key prefixes are stripped from string values. Long strings are truncated. The stack, when present, is a separate column and is redacted the same way.

## Administrators

`profiles.is_admin` defaults to false. The database trigger rejects changes unless the transaction sets `app.allow_admin_change`. Inserts without that setting are forced back to false. Profile sync on sign-in does not write the column.

Bootstrap the first administrator:

1. Set in `.env`: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (min 8 characters), and `SUPABASE_SERVICE_ROLE_KEY`.
2. Local Supabase: run `supabase status` and copy `SERVICE_ROLE_KEY` into `SUPABASE_SERVICE_ROLE_KEY`.
3. Run `pnpm seed:admin`, then sign in at `/login` with those credentials.

The script creates the Supabase auth user when missing, resets the password when the account already exists, and sets `profiles.is_admin`.

```sql
begin;
select set_config('app.allow_admin_change', 'on', true);
update public.profiles set is_admin = true where email = 'admin@example.com';
commit;
```

Later changes go through Monitoring → Access. That action refuses to remove the last administrator and writes `admin.role.grant` or `admin.role.revoke`. `requireAdmin()` reads the flag from the database on each request. It does not trust `user_metadata`.

Monitoring pages live under `/admin/monitoring`. The edge proxy treats `/admin` as a signed-in area. Queries are paginated and filtered in SQL. Displayed times and date filters use Philippine time (`Asia/Manila`, PHT, UTC+8). Stdout JSON `time` uses the same clock with an explicit `+08:00` offset. Rows stay `timestamptz` in the database.

## Retention

| Stream | Age |
| --- | --- |
| Audit | 365 days |
| Security | 180 days |
| Application | 30 days |

Deletes require `app.allow_log_purge` in the same transaction. Updates are always rejected. Row level security is enabled with no policies, and `anon` / `authenticated` have no grants. The Prisma connection bypasses RLS; the triggers are what keep the tables append-only.

Purge from the overview page, or from a trusted shell:

```bash
pnpm logs:prune
```

The script stops after 20 batches of 500 rows. Run it again to continue a large backlog.

## Later

Monthly range partitioning on `created_at`, and shipping the stdout JSON lines to an external collector, can wait until volume requires them. New audit actions and security classifications are TypeScript strings in `lib/logging/catalog.ts`, so they do not need a migration.
