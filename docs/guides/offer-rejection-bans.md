# Offer-rejection application restrictions ("bans")

Implemented 2026-10-01 from `CampusHire_Super_Admin_Ban_System_Execution_Plan.md`.
Code: `features/student-bans/`. Migration: `20261014000000_offer_rejection_ban`.

## 1. Behaviour

A **department admin** records that a placed student of **their own
department** rejected a specific offer. In one transaction the placement is
withdrawn (classified `STUDENT_OFFER_REJECTION`) and a ban is issued: the
student may not apply to their **next N eligible opportunities**. N is copied
from the **Super Admin's** institution policy at issue time; the request
carries no count. The student stays unplaced, keeps seeing every drive they
qualify for and keeps receiving notifications. With N = 4, opportunities 1–4
are restricted and 5 onward are open under the ordinary rules — and 1–4 stay
restricted after the 5th appears.

| Capability | Department admin | Super Admin | Student |
|---|---|---|---|
| See the policy count | Read-only | Yes | In their notice |
| Set the policy count | No | Yes (`saveBanPolicy`) | No |
| Issue a ban | Own department only (`rejectOfferAndBan`) | No (version 1) | No |
| Change one ban's N | No | Yes, audited (`adjustBan`) | No |
| Waive a ban | No | Yes, audited (`waiveBan`) | No |
| See ban history | Own department | All | Own record |

## 2. Qualification versus admission (the key design rule)

- **Qualification is unchanged.** The eligibility evaluator knows nothing about
  bans; a banned student is never hidden from a drive or a recipient list.
- **Admission is a separate gate.** `restrictionForDrive(bans, driveId)` decides
  whether applying is allowed. Every read path (drive list, detail, dashboard)
  shows the result; `applyToDrive` enforces it inside its transaction.

## 3. The opportunity ledger

`StudentDriveBanOpportunity` rows are appended, never changed or deleted
(trigger). One row per (ban, master drive), with a `sequence`:

- An opportunity counts when the drive is one the student could apply to now
  under every ordinary rule (standing, department, batch, final year, marks,
  department rule set, published instance, live master, open window) and they
  have not applied to it. Notifications — sent, muted, read, expired — play no
  part.
- New opportunities in one reconciliation are ordered by the department's
  `publishedAt`, then the drive's `createdAt`, then id. Later discoveries append
  in discovery order; earlier rows are never reordered.
- `sequence <= effectiveTargetCount` → restricted. The first row beyond N is
  recorded once ("admission has begun"), after which N may not be increased.
- A drive already restricted by an older ban does not use a newer ban's slot.

Reconciliation (`reconcileStudentBansInTx`) runs over the student's full
qualifying set, before any search or pagination: after issuance, at drive
publication, on the student's drive views and history reads, on the scheduled
job `/api/internal/bans/reconcile` (CRON_SECRET, daily 03:30), and inside the
final application transaction.

## 4. Concurrency and locks

`features/student-bans/domain/locks.ts`. Lock order everywhere: institution
settings row (issuance: shared; policy save: exclusive) → student → ban.
Placement creation (manual, and SELECTED in `move-application.ts`), placement
revocation, ban issue/adjust/waive, reconciliation and the application gate all
take the student lock, so they commit in one order. The application gate also
refuses if the student's active placements changed since its standing checks
ran. Ban transactions use `BAN_TRANSACTION_OPTIONS` (10 s wait, 30 s timeout).

## 5. Rules for edge cases

| Situation | Behaviour |
|---|---|
| N = 0 | Placement withdrawn, a zero-count ban kept as the record, nothing restricted |
| Another active placement | Refused (`OTHER_ACTIVE_PLACEMENTS`), listing them |
| A ban still allocating | New issue refused (`ALLOCATING_EXISTS`); Super Admin adjusts instead |
| Policy changed since the dialog opened | `POLICY_CHANGED` with the new count; nothing written |
| Missing policy row | `POLICY_UNAVAILABLE`; no fallback count |
| Duplicate request | Same `operationKey` or placement → original result, no second ban |
| Decrease N | Sequences above the new N become available; audited; student notified |
| Increase N | Only before admission has begun; refused after |
| Waive | All restrictions of that ban lifted; ledger and history kept |
| Restricted drive later cancelled | Slot stays used (no automatic refund) |
| Eligibility lost and regained | Same drive keeps its sequence |
| Correction revoke (`revokePlacement`) | Classified `RECORD_CORRECTION`; never creates or clears a ban |

## 6. What the student sees

- A mandatory `APPLICATION_RESTRICTION` notification on issue, adjustment and
  waiver (never mutable), naming the issuing admin, the count and the reason.
- A dashboard card: "Your restriction covers 4 eligible drives. 2 have been
  assigned; 2 more will be restricted…", with the assigned drives listed.
- On restricted drives: "Eligible — application restricted (opportunity 2 of 4)"
  instead of Apply; the company's external link is removed from the page and
  from the data sent to the browser. Details stay viewable.
- A drive-published notification to a restricted student says the drive is
  restricted for them.

**Limitation:** CampusHire cannot stop a student applying on an employer's own
website if they find the link elsewhere; that needs employer integration or a
policy process.

## 7. Database protections

- CHECKs: policy 0–100, targets 0–100, reasons ≥ 5 characters, complete
  waivers, classification only with a revocation, positive sequences.
- Partial unique index: one allocating (unwaived, incomplete) ban per student.
- Triggers: a ban's issuance is immutable and it is never deleted; the ledger
  and adjustment history are append-only; a revoked placement's classification
  is fixed like the rest of the revocation.

## 8. Tests

- `features/student-bans/__tests__/ban-policy.test.ts` — the pure rules
  (N = 4 timeline, N = 0/1, ordering, idempotence, episodes, adjustments).
- `tests/integration/offer-rejection-ban.integration.test.ts` — real Postgres:
  authorization (forged count, Super Admin, other department), POLICY_CHANGED,
  atomic issue, publication ordering, idempotent retry, refusal through the real
  `applyToDrive`, admission of the 5th drive, concurrent reconciliation,
  adjust/waive/policy rules and versions, and every history trigger.

## 9. Amendment: placed students and the higher-package rule (2026-10-01)

The ban plan assumed "a placed student is allocated nothing". With the
higher-package rule (`docs/guides/package-upgrade-policy.md`), a placed student can
qualify for a drive strictly above their package threshold. While a ban still
has slots, **only such qualifying upgrade drives consume them**; below-threshold
or unconfirmed drives never do. Drives already assigned stay restricted until
waived or adjusted, whatever later happens to the baseline. This is covered by
`tests/integration/package-upgrade-admission.integration.test.ts`.
