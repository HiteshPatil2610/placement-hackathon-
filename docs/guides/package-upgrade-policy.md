# Higher-package opportunities for placed students

Implemented 1 October 2026 from the owner’s Downloads execution plan. The rule
is `candidate annual INR CTC > highest active confirmed offer × X`. Equality
does not qualify. For 5 LPA and X = 1.50, 7.50 is excluded and 7.51 qualifies,
subject to the normal eligibility rules and any offer-rejection restriction.

## Policy and evidence

- Super Admin controls enable/disable and X in Settings. X is an exact decimal
  between 1.00 and 10.00, with at most two decimal places. Updates require a
  reason and observed policy version, and write an audit and durable job in
  the same transaction. The migration starts disabled at X = 1.50.
- Active manual/off-campus offers count too. Use the highest active offer;
  exclude revoked ones. Every active offer must have confirmed annual INR CTC.
  Any unknown offer blocks the placed-student exception. An unconfirmed drive
  also cannot grant an exception. Unplaced students retain ordinary rules.
- Super Admin confirms comparison values in Settings → Drive package confirmations
  (searchable, paginated, central and department drives). Central drive detail
  also exposes confirmation alongside its master controls in Recruitment Stages.
  Department admins confirm active placement amounts in their own student
  dialog. Students cannot attest amounts. Use guaranteed minimum annual INR CTC
  in LPA for a range; do not treat monthly stipends or foreign amounts as LPA.
- `PackageConfirmation` is append-only, with a monotonically increasing
  sequence, actor, time, basis and source amount/display. Editing a drive’s
  source amount/display invalidates its earlier confirmation. Original offers
  are never edited to repair a comparison amount. A selected offer copies the
  current confirmed normalized amount and creates its own confirmation evidence.
- PostgreSQL `package_upgrade_decisions` performs all monetary arithmetic with
  NUMERIC. Baseline, multiplier, candidate and unrounded threshold cross into
  application snapshots/UI as decimal strings. No authoritative JS calculation.

## Admission, history and bans

The shared evaluator consumes scoped SQL decisions in student discovery,
detail, notifications, admin eligibility previews and application admission.
Approval, opt-in, department, batch, marks, academic/skill rules, lifecycle and
open-window checks still apply. Submitted drives are excluded from new-drive
notifications. Students continue to be placed in rosters and reports.

The final application transaction locks policy → student → drive/department
configuration/academic row, reloads current records, verifies that the reviewed
profile and configuration have not changed, re-evaluates the exact package
decision and then enforces the ban ledger. The application, schema-v4 snapshot,
stage event and audit commit together. Snapshots include the policy version,
X, active offer IDs, baseline, exact threshold, candidate and decision.

Existing submission snapshots grandfather the package gate at final selection;
explicit BACKFILL snapshots have legacy handling without inventing old X values.
Current academic verification and pipeline guards remain mandatory. Applying
does not withdraw an offer. Final selection creates a new active placement and
raises the baseline where appropriate. Revocation recalculates the baseline.

A qualifying upgrade can consume a ban opportunity. Restricted drives remain
visible and notify the student with a restriction explanation; the final apply
gate refuses them. Admin issuance and Super Admin count editing retain the ban
feature’s existing permissions. No placement report definition changes.

## UI and notification operations

- Super Admin Settings: enable, X, strict-boundary example, reason, save/cancel,
  policy actor/version/time, and “Process pending drive notifications”.
- Super Admin drive package review and admin placement dialog: annual-CTC confirmation,
  provenance reference, attestation, and current confirmed amount/actor/date.
- Department Settings: read-only policy. Admin eligible lists distinguish
  already placed students with an eligible upgrade.
- Student dashboard: confirmed baseline and exact threshold, or a missing
  confirmation/disabled explanation. Drive cards/detail show upgrade reasons.
  Ban controls/messages remain separate.

Eligibility changes on the next read and is enforced again at submission.
Notification reconciliation is durable and idempotent, with batches of 25 and
an exclusive job claim. Failures retain the last committed cursor, release the
claim, and retry. Offer changes target one student; drive confirmations target
placed students in published departments; policy changes scan approved,
opted-in students with active accounts. A policy scan can take multiple batches.
Super Admin can continue it manually. Student visits reconcile their own new
opportunities; Super Admin notification visits continue queued work.

`/api/cron/package-policy` requires a constant-time checked Bearer CRON_SECRET.
The configured daily schedule is 03:45 UTC (09:15 IST). Configure the existing
CRON_SECRET in the deployment; keep the route protected. Delivery uses the
existing per-student/per-drive key and expiry, so retries do not duplicate it.
Old notifications are historical messages: opening their link and applying
always recheck current eligibility, so an old notification cannot grant access.

## Verification and rollout

Final local verification (after the review pass below): 1,889 unit tests in
111 files pass, TypeScript 0 errors, lint clean, and all 83 real-database
tests in 11 files pass (package SQL 2, package admission end-to-end 6,
offer-rejection 20). Authenticated UI interactions
are not yet verified in a signed-in browser. The local preview is launched with
process-only database overrides to the final test branch; .env is not changed.


Migration: `prisma/migrations/20261015000000_package_upgrade_policy/migration.sql`.
It adds policy fields, confirmation and reconciliation tables, CHECKs,
history protection, notification event and SQL comparison function. It does
not attest or rewrite any legacy amounts. It depends on the existing pending
migrations, including the offer-rejection ban migration.

Rehearsed successfully on fresh production clone
`verify-package-final-20261001` (`br-round-grass-b3us1e2w`). The schema drift check
returned an empty migration. Real database tests cover exact boundaries,
fractional unrounded thresholds, unknown offers, highest active offer,
revocation, changed drive data, immutable history and concurrency. The reader
was observed blocked behind an in-flight offer confirmation and used the new
baseline after commit. An intentional `>=` mutation was caught by the equality
test and immediately restored. The earlier rehearsal branch
`verify-package-upgrade-20260930` is also retained; neither is production.

Production remains unchanged. The latest applied production migration is
`20261009000000_pre_drive_session`; seven migrations remain:

1. `20261009000000_rate_limit_buckets`
2. `20261010000000_academic_verification`
3. `20261011000000_application_transition_version`
4. `20261012000000_audit_log_append_only`
5. `20261013000000_webhook_delivery_ledger`
6. `20261014000000_offer_rejection_ban`
7. `20261015000000_package_upgrade_policy`

The repository migration process requires owner confirmation before production.
After approval: create a `pre-package-upgrade-backup-20261001` branch, deploy
the reviewed pending migrations, verify schema and history protections read-only,
confirm applicable drive/placement amounts, and enable the policy deliberately
in Super Admin Settings. No bulk auto-confirmation or destructive reset.
Retain the verification branches until the owner approves their deletion.

Local preview: http://localhost:3000/super-admin-dashboard/settings, using the final verification branch. Browser navigation was verified to reach the Clerk sign-in form; the new authenticated screens still need a signed-in UI review. Temporary helper scripts, test logs and temporary connection files were removed.

## Review and hardening pass (1 October 2026)

An audit of this implementation against the execution plan, with these fixes:

- **Policy-change scans target placed students only.** The multiplier decides
  nothing for an unplaced student, so the worker no longer scans or sends the
  policy notice to every approved student.
- **The offer-rejection revoke queues reconciliation** (`revocation:<id>`), as a
  correction revoke does, so the student's newly open drives are discovered
  without waiting for a visit.
- **The policy save creates the settings singleton** (migration defaults) when
  it is missing, instead of reporting a false version conflict.
- **Stale "permanently excluded" text replaced** in the student dashboard,
  placement panel, placement confirm dialog, Placement tab, landing page,
  evaluator reason, code comments, schema comment and architecture doc.
- **New tests:**
  - `tests/integration/package-upgrade-admission.integration.test.ts` (real
    `applyToDrive`): refuses a package equal to the threshold, refuses an
    unconfirmed drive amount, refuses a qualifying upgrade that a ban
    restricts, and admits the next upgrade with the exact decision in the
    snapshot. Every placed-student application is refused once the policy is
    disabled. Below-threshold and unconfirmed drives never consume a ban slot.
  - Unit tests: grandfathered selection (admitted submission yes; missing
    evidence never bypasses), the singleton upsert, and the placed-only
    policy scan.
- **Test branch re-synced:** the isolated test branch carried an earlier copy
  of this migration without `PackageConfirmation.sequence`. The missing column,
  index and current comparison function were applied there only; the schema
  diff against the test branch is now empty. Production was not touched.

Security review: every server action and server query authorizes from the
session (Super Admin for policy and drive amounts; an active department admin
in an active department, scoped to their own students, for placement amounts;
students can attest nothing). Inputs use strict zod schemas with exact decimal
regexes. Mutations are rate-limited (`packagePolicyWrite`) and audited, and
confirmation history is append-only by trigger. All money comparison is
parameterized SQL NUMERIC. Missing policy, evidence or amounts never grant an
exception. The final admission re-decides under policy → student → drive locks
with version guards. Ineligible direct links return no drive payload, so no
external apply link leaks. The cron route compares its secret in constant time.
