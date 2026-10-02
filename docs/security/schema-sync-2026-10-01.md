# Database schema synchronization rehearsal — 1 October 2026

## Cause

The local app connects to Neon project `summer-waterfall-74236938`, production
branch `br-summer-glitter-b3zznyom`. Its Prisma client expects
`StudentAcademic.version`, but production lacks the academic verification
columns. The `t1.version` error comes from the academic relation in the student
profile join, not a missing column on `Student`.

Both `.env` and `.env.local` point to the same endpoint. No database connection
credentials were changed.

## Pending migrations

1. `20261009000000_rate_limit_buckets` — rate limit bucket and lease tables.
2. `20261010000000_academic_verification` — academic version and verification
   fields, foreign key and index. Existing academic records default to version
   1, SELF_REPORTED and STUDENT_SELF_REPORT.
3. `20261011000000_application_transition_version` — application concurrency
   version defaulting to 0.
4. `20261012000000_audit_log_append_only` — audit result column, classify existing
   denial/failure events, enforce allowed results and append-only triggers.
5. `20261013000000_webhook_delivery_ledger` — webhook delivery table and index.

These existing migrations contain no table/column drops or record deletions.
They do change audit result classifications and academic trust defaults.

## Rehearsal and verification

Created fresh production clone `verify-schema-sync-20261001`
(`br-cold-glitter-b3ryrzo0`). Verified its branch ID through Postgres before
running Prisma Migrate over its direct connection.

- `prisma migrate deploy`: all five pending migrations applied successfully.
- Prisma relation joins matching the profile query's relations: passed for all
  four students, including academic records and skill status.
- All three academic records have version 1 and SELF_REPORTED status.
- Counts before and after: 3 academic records, 4 applications, 71 audit entries.
- `prisma migrate diff --from-url <rehearsal connection>
  --to-schema-datamodel prisma/schema.prisma --exit-code`: exit 0, no differences.

The rehearsal branch is retained. Production completion is recorded below.

## Production completion

Backup branch `pre-schema-sync-backup-20261001` (`br-muddy-base-b382mq9o`)
was created from production before applying changes.

After the user's explicit approval, verified the production branch ID and ran
`prisma migrate deploy` over its direct connection. All five migrations applied
successfully; all 33 repository migrations are now recorded as completed.

- Executed the actual `getStudentProfileByUserId` function over the application's
  pooled connection for all four students: passed without the missing-column
  error. No profile data was printed.
- Record counts remain 3 academic records, 4 applications and 71 audit entries.
- Production-to-Prisma schema diff: exit 0, no differences.
- Browser dashboard rendering was not inspected. Refresh the dashboard to clear
  the old error screen; a running dev server need not regenerate the client
  because the client already contains the required fields.

Do not run `prisma migrate dev`, reset, or `db push` against production. No code
workaround or edits to committed migrations are needed.
