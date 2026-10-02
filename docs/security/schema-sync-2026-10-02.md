# Dashboard policy schema synchronization — 2 October 2026

The student dashboard called `package_upgrade_decisions(text[], text[])`, but
the connected production database lacked the two latest migrations. The local
generated Prisma client also lacked the ban models and package policy fields.

## Rehearsal

Created an isolated copy of the application database and applied the existing migrations:

- `20261014000000_offer_rejection_ban`
- `20261015000000_package_upgrade_policy`

The rollback-only package integration test covering strict thresholds,
confirmations, revocation, unknown amounts and immutable history passed.
Prisma's database-to-schema drift check found no differences. The package
summary query returned the expected results for all existing students.

## Production completion

After user approval, attempted a backup branch; Neon rejected it because the
project had reached its branch limit. Created a production backup snapshot instead.

Verified the production database target before running `prisma migrate deploy`
over the direct connection. Both migrations completed; all repository migrations
are recorded as applied.

Read-only verification of the application package query and ban reconciliation
passed for all existing students. Student, placement, application and audit
record counts were unchanged. No bans were created.
Production-to-Prisma schema comparison found no differences.

Stopped only the identified CampusHire Next.js development processes,
successfully regenerated Prisma Client 6.19.3 and restarted development on
port 3000. An authenticated browser dashboard rendering was not inspected.
No database credentials or environment files were changed.
