# CampusHire — Security Discovery (Pass / Fail)

- **Date:** 2026-09-26
- **Source:** static review of the `test` branch. The full evidence (file:line, attack scenarios, fixes) is in [security-audit-report.md](<security-audit-report.md>). The `SEC-xxx` ids below refer to that report.

## Remediation status (updated 2026-09-29)

The tables below are the original audit baseline. Fixes since then:

| Unit | Finding | Status | Proof |
|---|---|---|---|
| 01 | SEC-001 stored XSS via `javascript:` links | ✅ fixed (uncommitted) | `lib/__tests__/safe-url.test.tsx`, `tests/integration/unsafe-url-cleanup.integration.test.ts` |
| 02 | SEC-002 email re-link / admin takeover | ✅ fixed (uncommitted; **production migration pending**) | `lib/__tests__/identity-binding.test.ts`, `account-deactivation.test.ts`, `tests/integration/user-deactivation.integration.test.ts` |
| 02 | SEC-010 cascade delete + silent webhook failures | ✅ fixed in Units 02 + 04 (deactivate instead of delete; RESTRICT on student→application, student→placement, user→student, user→dept-admin; webhook verifies the raw body, returns 500 on failure, idempotent) | webhook suites, `identity-integrity.integration.test.ts` |
| 04 | SEC-002 follow-ups: verified email required, case-insensitive email unique index, invitation department from the row | ✅ fixed (uncommitted; **production migration pending**) | `identity-binding.test.ts`, `admin-invitations.test.ts`, integration |
| 04 | **New:** production Clerk webhook crashed on every genuine delivery (svix 2.x `verify()` returns nothing) | ✅ fixed — needs deploy | `clerk-webhook-signature.test.ts` (real Svix) |
| 03 | SEC-006 security headers | ⚠️ fixed except CSP enforcement: frame protection, nosniff, referrer, permissions, HSTS enforced; full CSP report-only | `lib/__tests__/security-headers.test.ts`, live header and iframe checks |
| 05 | SEC-006 nonce-based CSP (no inline scripts), HSTS without includeSubDomains/preload, CSP report collector | ⚠️ report-only; public pages + Clerk: 0 violations; signed-in pages pending | `security-headers.test.ts`, `csp-report.test.ts`, live audit |
| 03/05 | SEC-022 `X-Powered-By` removed; `remotePatterns` pinned to this store's `/company-logos/**` | ✅ fixed | same tests + live `/_next/image` probes |
| 06 | SEC-008 profile-action error leakage | ✅ fixed; unexpected errors use generic fallbacks, typed user-facing errors remain readable | `academic-record-rules.test.ts` |

Still open: SEC-003, SEC-004 (needs a product decision), SEC-005, SEC-007, SEC-009, LOW items (SEC-017, SEC-019 and SEC-023 partly done).

**Legend:**
- ✅ **PASS**: verified in code
- ❌ **FAIL**: vulnerable or missing
- ⚠️ **PARTIAL**: works but has a gap
- ❔ **UNVERIFIED**: needs production config, live testing or external tools

---

## Scorecard

| Area | Result | Blocking issue |
|---|---|---|
| Authentication | ⚠️ PARTIAL | SEC-002 admin account re-link by email |
| Authorization / RBAC | ✅ PASS | — |
| IDOR / BOLA | ✅ PASS | — (Blob URLs are the exception, see Storage) |
| Cross-department isolation | ✅ PASS | minor: SEC-013 skill queue |
| Server actions | ✅ PASS | minor: SEC-017 |
| API route handlers | ✅ PASS | — |
| Rate limiting | ❌ FAIL | SEC-005 none anywhere |
| Input validation | ⚠️ PARTIAL | SEC-001 `javascript:` URLs accepted; SEC-012 length limits |
| XSS | ❌ FAIL | SEC-001 stored XSS against admins |
| CSRF | ✅ PASS | — |
| File upload | ⚠️ PARTIAL | SEC-007 client MIME and extension trusted |
| Storage (Vercel Blob) | ❌ FAIL | SEC-003 private documents on public URLs |
| SQL injection | ✅ PASS | — |
| Database integrity | ⚠️ PARTIAL | SEC-010 cascade delete; SEC-018 audit log mutable |
| Secrets | ✅ PASS | — |
| Webhooks | ⚠️ PARTIAL | SEC-010 silent failures; SEC-023 raw body |
| Business logic / eligibility | ❌ FAIL | SEC-004 self-reported CGPA/backlogs |
| Logging / audit | ⚠️ PARTIAL | SEC-018, SEC-019 |
| Dependencies | ⚠️ PARTIAL | SEC-009 vulnerable `xlsx` |
| Security headers / production config | ❌ FAIL | SEC-006 no CSP / frame protection |

**Totals:** 0 critical · 4 high · 6 medium · 13 low

---

## 1. Authentication

| Check | Result | Notes |
|---|---|---|
| Every protected page/action authenticates server-side | ✅ PASS | `auth()` → DB `User` row via `lib/auth.ts` |
| Unauthenticated users blocked by middleware | ✅ PASS | redirected to `/sign-in` |
| Role read from the database, not the client or Clerk metadata | ✅ PASS | `requireRole` uses `User.role` |
| No client-supplied `userId` trusted | ✅ PASS | identity always from the session |
| Disabled department admin loses access immediately | ✅ PASS | `requireDepartmentAdmin` checks status and department |
| Existing account cannot be taken over by a new sign-up | ❌ FAIL | **SEC-002**: email collision re-links the row, role included |
| Super Admin can be disabled in-app | ❌ FAIL | no disable state; relies on Clerk delete, which fails silently |
| Middleware denies when the role claim is missing | ⚠️ PARTIAL | **SEC-011**: fails open; pages re-check, so not exploitable today |
| Clerk email verification required at sign-up | ❔ UNVERIFIED | Clerk dashboard setting |
| Session lifetime / inactivity timeout sensible | ❔ UNVERIFIED | Clerk dashboard setting |
| Session token includes `publicMetadata` | ❔ UNVERIFIED | Clerk dashboard setting (`docs/setup/CLERK_SETUP.md` §6) |

## 2. Authorization / RBAC

| Check | Result | Notes |
|---|---|---|
| Every server action has a role check | ✅ PASS | all 86 `"use server"` modules checked |
| Student cannot perform admin actions | ✅ PASS | `requireStudent` / `requireDepartmentAdmin` / `requireSuperAdmin` |
| Dept Admin cannot perform Super Admin actions | ✅ PASS | |
| No UI-only protection | ✅ PASS | none found |
| Student cannot promote themselves | ✅ PASS | no role field accepted anywhere |
| Dept Admin cannot become Super Admin | ✅ PASS | no code path creates SUPER_ADMIN |
| Unguarded server-action exports | ⚠️ PARTIAL | **SEC-017** `fanOutDeadlineReminder` (not client-reachable); `getActiveDepartments` (public data) |

## 3. IDOR / BOLA

| Check | Result | Notes |
|---|---|---|
| Application record by id | ✅ PASS | owner / dept / super admin check |
| Student detail, placements, academic record by id | ✅ PASS | dept match; "not found" = "not yours" |
| Certification / project / experience edit and delete | ✅ PASS | ownership verified |
| Notification mark-read | ✅ PASS | `where {id, userId}` |
| Stage move / bulk move / placement revoke / drop | ✅ PASS | dept and drive scoped |
| Drive detail for students (unpublished drives) | ✅ PASS | requires PUBLISHED instance in own dept |
| Announcements edit by id | ✅ PASS | `canManageAnnouncement` |
| Exports by driveId | ✅ PASS | must run the drive |
| Files by URL | ❌ FAIL | **SEC-003**: anyone with the URL can read it |

## 4. Cross-Department Isolation

| Check | Result | Notes |
|---|---|---|
| Dept A cannot read Dept B students | ✅ PASS | |
| Dept A cannot read or write Dept B drives / instances | ✅ PASS | keyed on the session department |
| Dept A cannot read or move Dept B applications | ✅ PASS | |
| Dept A cannot export Dept B data | ✅ PASS | a request's `departmentId` is ignored for dept admins |
| Dept A cannot see Dept B analytics | ✅ PASS | raw SQL bound to the session dept |
| `departmentId` from the request trusted | ✅ PASS | never trusted for dept admins |
| Dept A cannot affect Dept B students at all | ⚠️ PARTIAL | **SEC-013**: rejecting a pending skill removes it from every department |

## 5. Server Actions

| Check | Result | Notes |
|---|---|---|
| Auth / role / ownership / department checks | ✅ PASS | |
| Zod input validation | ✅ PASS | nearly everywhere |
| Mass assignment / over-posting | ✅ PASS | explicit field mapping; unknown keys stripped |
| Transactions on multi-row writes | ✅ PASS | |
| State-transition validation | ✅ PASS | lifecycle and pipeline transition functions |
| Safe error messages | ❌ FAIL | **SEC-008**: raw Prisma messages returned from profile actions |
| Rate limiting | ❌ FAIL | **SEC-005** |

## 6. API Route Handlers

| Check | Result | Notes |
|---|---|---|
| Auth before reading the body | ✅ PASS | all 5 non-webhook routes |
| Role checks | ✅ PASS | |
| Output filtering (no full DB objects) | ✅ PASS | `{success, url/error}` only |
| Request size limits | ⚠️ PARTIAL | per-file checks after buffering; platform cap only |
| Origin check on upload routes | ⚠️ PARTIAL | relies on SameSite=Lax; add as defense in depth |

## 7. Rate Limiting

| Check | Result |
|---|---|
| Uploads (photo, documents, logo, attachments) | ❌ FAIL |
| Roster import (xlsx parse) | ❌ FAIL |
| Student registration (MIS lookup) | ❌ FAIL |
| Application submission | ❌ FAIL (the unique index stops duplicates) |
| Exports | ❌ FAIL |
| Skill search / notification polling | ❌ FAIL |
| Announcements / reminders | ⚠️ PARTIAL (daily dedupe on reminders only) |
| Login / OTP | ❔ UNVERIFIED (handled by Clerk) |

## 8. Input Validation

| Check | Result | Notes |
|---|---|---|
| Server-side schema validation | ✅ PASS | zod |
| Enums enforced | ✅ PASS | |
| Numeric ranges (CGPA, percentages, backlogs) | ✅ PASS | |
| Drive URLs (JD, PPT, apply link) | ✅ PASS | forced to `https://` |
| Application-form links | ✅ PASS | http(s) only |
| Profile URLs (LinkedIn, GitHub, portfolio, project, credential, documents) | ❌ FAIL | **SEC-001**: `javascript:` / `data:` accepted |
| Photo / logo URL restricted to own Blob store | ❌ FAIL | **SEC-015**: any host |
| String length limits on every text field | ⚠️ PARTIAL | **SEC-012** |

## 9. XSS

| Check | Result | Notes |
|---|---|---|
| No `dangerouslySetInnerHTML` | ✅ PASS | none in the codebase |
| Announcement rich text safe | ✅ PASS | React nodes only, http(s) links only |
| Job descriptions / company info safe | ✅ PASS | rendered as text |
| Admin-facing student profile links safe | ❌ FAIL | **SEC-001**: `student-details-dialog.tsx:553,570` |
| CSP as a second layer | ❌ FAIL | **SEC-006** |

## 10. CSRF / Clickjacking

| Check | Result | Notes |
|---|---|---|
| Server actions protected (POST + Origin check) | ✅ PASS | Next.js 15 built-in |
| Cookie SameSite | ✅ PASS | Clerk `Lax` |
| Clickjacking protection | ❌ FAIL | **SEC-006**: no `frame-ancestors` / `X-Frame-Options` |

## 11. File Upload

| Check | Result | Notes |
|---|---|---|
| Max file size | ✅ PASS | 2–5 MB |
| Type allowlist | ✅ PASS | SVG and HTML excluded by MIME |
| Server-derived storage path (no path traversal) | ✅ PASS | |
| Uploader authorization | ✅ PASS | |
| MIME verified from file bytes (magic bytes) | ❌ FAIL | **SEC-007** |
| Extension derived server-side | ❌ FAIL | **SEC-007**: taken from the client filename |
| Old file deleted on replace | ❌ FAIL | **SEC-003** |
| Roster import cleaned up if not committed | ❌ FAIL | **SEC-003** |

## 12. Storage (Vercel Blob)

| Check | Result | Notes |
|---|---|---|
| `BLOB_READ_WRITE_TOKEN` server-only | ✅ PASS | |
| Private documents access-controlled | ❌ FAIL | **SEC-003**: all `access: "public"` |
| Unguessable file URLs | ❌ FAIL | deterministic paths, no random suffix |
| URL expiry / signed URLs | ❌ FAIL | permanent |
| Download authorization / audit | ❌ FAIL | not possible with public URLs |

## 13. Applications & Snapshots

| Check | Result | Notes |
|---|---|---|
| Apply only to own-department published drives | ✅ PASS | |
| Deadline / window enforced server-side | ✅ PASS | |
| Apply once (code + DB unique) | ✅ PASS | |
| No edit or withdraw after submission | ✅ PASS | no path + DB trigger |
| Read-only form values come from the profile, not the request | ✅ PASS | |
| Snapshot immutable | ✅ PASS | DB trigger |
| SELECTED is final | ✅ PASS | DB trigger |
| Concurrent stage moves safe | ⚠️ PARTIAL | **SEC-014**: last writer wins (no compare-and-set) |

## 14. Drives

| Check | Result | Notes |
|---|---|---|
| Origin / owner set from the session, never the form | ✅ PASS | `.strict()` schema + DB CHECK |
| Locked fields refused after publish | ✅ PASS | server-side |
| Publish gated on readiness | ✅ PASS | |
| Cancellation needs a reason, recorded | ✅ PASS | CHECKs |
| Unassign refused when applications exist | ✅ PASS | |
| Illegal lifecycle transitions refused | ❔ UNVERIFIED | code looks right; needs a direct-call test |
| Concurrent publish | ❔ UNVERIFIED | |

## 15. Eligibility

| Check | Result | Notes |
|---|---|---|
| Computed server-side | ✅ PASS | |
| Uses DB records, not request values | ✅ PASS | |
| Department / batch not changeable by the student | ✅ PASS | |
| Academic data (CGPA, backlogs, %) verified | ❌ FAIL | **SEC-004**: self-reported, never verified |

## 16. Placement / Selection

| Check | Result | Notes |
|---|---|---|
| Only a dept admin selects, own dept, OFFER stage | ✅ PASS | |
| SELECTED refused in bulk | ✅ PASS | |
| No double placement per application | ✅ PASS | unique index |
| Package / company copied from the drive, not the request | ✅ PASS | |
| Placement history immutable except one revocation | ✅ PASS | DB trigger |
| Student cannot mark themselves placed | ✅ PASS | |

## 17. Admin Invitations

| Check | Result | Notes |
|---|---|---|
| Only the Super Admin invites | ✅ PASS | |
| Invitation cannot grant SUPER_ADMIN | ✅ PASS | role hard-coded to DEPT_ADMIN |
| Department / role not user-modifiable | ✅ PASS | server-set Clerk `publicMetadata` + DB row match |
| Expiry, one-time use, revocation | ✅ PASS | |
| Token entropy / brute force | ✅ PASS | Clerk ticket |

## 18. Webhooks

| Check | Result | Notes |
|---|---|---|
| Signature verified (Svix) | ✅ PASS | |
| Timestamp tolerance | ✅ PASS | Svix ±5 min |
| Verified against the raw body | ⚠️ PARTIAL | **SEC-023**: re-serialized JSON |
| Replay / idempotency (svix-id) | ⚠️ PARTIAL | mostly idempotent handlers, no id store |
| Failures retried | ❌ FAIL | **SEC-010**: always returns 200 |
| `user.deleted` safe for history | ❌ FAIL | **SEC-010**: hard delete + cascade |

## 19. Notifications & Announcements

| Check | Result | Notes |
|---|---|---|
| Users read and modify only their own notifications | ✅ PASS | |
| Students cannot create notifications | ✅ PASS | |
| Dept admin cannot target another department | ✅ PASS | forced to own dept |
| URGENT priority restricted to the Super Admin | ✅ PASS | |
| Spam protection | ⚠️ PARTIAL | dedupe keys yes, rate limits no |

## 20. Exports

| Check | Result | Notes |
|---|---|---|
| Department scope from the session | ✅ PASS | |
| Column allowlist per role | ✅ PASS | |
| Row cap | ✅ PASS | refused, not truncated |
| CSV formula injection defused | ✅ PASS | |
| Exports audited | ✅ PASS | |
| Repeated-export throttling | ❌ FAIL | **SEC-005** |

## 21. SQL / Database

| Check | Result | Notes |
|---|---|---|
| No SQL injection in `$queryRaw` | ✅ PASS | tagged templates; `Prisma.raw` only on constants |
| Unique constraints on business rules | ✅ PASS | |
| Immutability triggers on history tables | ✅ PASS | |
| AuditLog immutable in the DB | ❌ FAIL | **SEC-018** |
| Deleting a user preserves application history | ❌ FAIL | **SEC-010**: `Student.user` Cascade |

## 22. Secrets & Environment

| Check | Result | Notes |
|---|---|---|
| No secrets in tracked files | ✅ PASS | flagged lines are placeholders |
| No `.env` ever committed | ✅ PASS | git history clean |
| No secrets in `NEXT_PUBLIC_*` | ✅ PASS | |
| No hardcoded credentials | ✅ PASS | |
| Webhook / Blob secrets required in production | ⚠️ PARTIAL | optional in `lib/env.ts` |
| Local production DB dump | ⚠️ PARTIAL | **SEC-020**: `backups/*.dump` (gitignored) |
| Vercel env scoping (Preview ≠ Prod) | ❔ UNVERIFIED | |

## 23. Security Headers & Production Config

| Check | Result |
|---|---|
| Content-Security-Policy | ❌ FAIL |
| X-Frame-Options / frame-ancestors | ❌ FAIL |
| X-Content-Type-Options | ❌ FAIL |
| Referrer-Policy | ❌ FAIL |
| Permissions-Policy | ❌ FAIL |
| Strict-Transport-Security | ❔ UNVERIFIED (Vercel default) |
| CORS (no wildcard) | ✅ PASS (no CORS configured) |
| Open redirects | ✅ PASS (relative paths only) |
| SSRF | ✅ PASS (only fetch is to own Blob upload, owner-checked) |
| `images.remotePatterns` pinned to own store | ⚠️ PARTIAL (**SEC-022**) |
| `poweredByHeader` disabled | ⚠️ PARTIAL (**SEC-022**) |
| Browser storage holds no tokens / PII | ✅ PASS (only a UI flag and a drive-form draft) |

## 24. Logging & Audit

| Check | Result | Notes |
|---|---|---|
| Sensitive admin operations audited | ✅ PASS | invites, drives, stages, placements, drops, imports, exports |
| No passwords / tokens logged | ✅ PASS | |
| No PII in logs | ⚠️ PARTIAL | **SEC-019**: emails in webhook logs |
| File access audited | ❌ FAIL | impossible with public URLs |
| Failed authorization attempts logged | ❌ FAIL | |

## 25. Dependencies & Supply Chain

| Check | Result | Notes |
|---|---|---|
| Next.js patched against the middleware bypass (CVE-2025-29927) | ✅ PASS | 15.5.25 |
| No critical advisories | ✅ PASS | |
| No high advisories on the request path | ❌ FAIL | **SEC-009** `xlsx` 0.18.5 |
| Build-tool advisories | ⚠️ PARTIAL | **SEC-021** prisma → deepmerge-ts, next → postcss |
| Install scripts only in expected packages | ✅ PASS | |
| CI/CD secret exposure | ✅ PASS (no CI present) |
| Dependency / secret scanning in CI | ❌ FAIL (none) |

## 26. Business Logic

| Can a student… | Result |
|---|---|
| apply after the deadline / drive closed? | ✅ PASS (refused) |
| apply twice? | ✅ PASS (refused) |
| apply while placed? | ✅ PASS (refused) |
| modify or withdraw after submission? | ✅ PASS (refused) |
| fake their CGPA/backlogs to become eligible? | ❌ FAIL (**SEC-004**) |

| Can an admin… | Result |
|---|---|
| publish or edit another department's drive? | ✅ PASS (refused) |
| access another department's applicants? | ✅ PASS (refused) |
| modify locked recruitment data? | ✅ PASS (refused) |
| create a Super Admin invitation? | ✅ PASS (refused) |
| remove a skill from another department's students? | ⚠️ PARTIAL (**SEC-013**) |

---

## Still to verify (not checkable from source code)

- [ ] Clerk: email verification required, no unverified-email OAuth, session token includes `publicMetadata`, session timeouts, account self-deletion disabled, allowed redirect origins
- [ ] Vercel: env scoping per environment, HSTS on the custom domain, preview protection
- [ ] Neon: least-privilege runtime role, IP allow-list, backups/PITR
- [ ] Vercel Blob: URLs really deterministic; how `.html` uploads are served
- [ ] Live multi-role testing: student, two dept admins (different departments), Super Admin, with replayed requests and swapped ids
- [ ] DAST scan (OWASP ZAP / Burp) on staging

## Fix order

1. SEC-001: safe URL schema + safe links (small)
2. SEC-002 + SEC-010: no email re-link, soft-deactivate users, no cascade delete
3. SEC-006: security headers (CSP in Report-Only first)
4. SEC-003 + SEC-007: private/authenticated files, byte-sniffed types
5. SEC-005: rate limiting
6. SEC-008, SEC-009: generic errors, replace `xlsx`
7. SEC-004: product decision on academic data verification
8. LOW items (SEC-011 … SEC-023)
