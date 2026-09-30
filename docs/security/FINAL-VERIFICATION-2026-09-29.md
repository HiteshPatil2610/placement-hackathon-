# CampusHire — Final Security Verification

**Date:** 2026-09-29 · **Branch:** `test` @ `c738055` · **Mode:** adversarial verification, no app changes made during the pass.

## How to read this

`PASS` is only claimed where an **executed test produced evidence** in this
environment. Where the only basis is reading the source, the result is
`PARTIAL` (code-verified, not exercised at runtime) and says so. Anything that
needs a real staging deployment, real cloud credentials, or a tool this
sandbox could not obtain is `UNVERIFIED` with the reason. Nothing is `PASS`
"because the code looks correct."

### What this environment could and could not do

| Capability | Status | Note |
| --- | --- | --- |
| Local Postgres 16, all 32 migrations applied as a non-superuser | ✅ | schema matches `schema.prisma`, zero drift |
| App's own integration suite vs. real Postgres | ✅ | 52/55 pass; 3 failures are stale tests, analysed below |
| Production build (`next build`) + `next start` | ✅ | built and served locally on :3100 |
| Live **unauthenticated** HTTP attacks | ✅ | headers, access control, webhook, path traversal, file probes |
| `npm audit` on the real lockfile | ✅ | 0 advisories |
| Live **authenticated** attacks with forged sessions | ❌ | minting session JWTs / standing up a fake Clerk IdP was blocked by the environment's safety policy; done instead by code review + the app's own auth-mocking integration tests |
| OWASP ZAP / Burp | ❌ | ZAP image blocked by the container's egress proxy (GHCR blob host `403`, Docker Hub `429`); a manual DAST-equivalent pass was done instead |
| Clerk / Vercel / Neon / Blob dashboards | ❌ | no credentials or staging URL in this environment |

---

## Findings table

| ID | Area | Result | Evidence | Attack test | Remediation | Remaining risk |
| --- | --- | --- | --- | --- | --- | --- |
| A-1 | Unauthenticated access to protected pages | **PASS** | All of `/student-dashboard`, `/admin-dashboard`, `/super-admin-dashboard`, sub-routes → `307 → /sign-in` | `curl` with no session | — | None |
| A-2 | Unauthenticated access to protected APIs | **PASS** | `/api/files/*`, `/api/students/*`, `/api/admin/*` → `307 → /sign-in`; `/api/internal/files/cleanup` GET `401`, POST `405` | direct `curl` | — | None |
| A-3 | Role missing from session token → lock-out (the reported bug) | **PASS** | fix `c738055`: middleware falls back to Clerk Backend API for the server-set role; 25 unit + full suite green | reproduced original 403, verified fallback path | Enforce the Clerk session-token `publicMetadata` claim in the dashboard to avoid the per-request lookup | Low — extra API call per protected request until the claim is enforced |
| A-4 | Role cannot be set from the client | **PASS** | `roleFromSessionClaims` reads only `sessionClaims.publicMetadata.role`; unit tests assert a top-level `role`/tampered claim is ignored; identity-integrity integration test: "new verified identity gets STUDENT whatever its metadata claims" | tampered-claim unit + integration tests (executed) | — | None |
| A-5 | Email verification required; unverified email gets no privilege | **PASS** | `resolveCurrentAccount` returns `email-unverified` (no account) when Clerk `verification.status !== "verified"`; integration test "an unverified email opens no account" passed | executed integration test | — | Depends on Clerk dashboard also requiring verification at sign-up (see C-1) |
| A-6 | Disabled user cannot reach protected resources | **PASS** | `getCurrentUser` throws `AccountDisabledError` for `disabledAt`; every `require*` routes through it; integration test "a Super Admin deactivated by another cannot authenticate" passed | executed integration test | — | None |
| A-7 | OAuth behaviour / session lifetime / idle timeout / redirect origins / self-deletion | **UNVERIFIED** | Clerk-dashboard settings, not in code | — | Verify in Clerk dashboard (C-1) | Unknown until checked |
| R-1 | Cross-role dashboard (wrong role) | **PARTIAL** | `middleware.ts` returns `403` for a role that doesn't match the route; `protectedAccessDecision` unit-tested for every role/route pair | code + unit tests; **not** exercised with a live wrong-role session (forging blocked) | Confirm once with real accounts in staging | Low |
| R-2 | Per-action role enforcement (RBAC) | **PARTIAL** | every `"use server"` action calls `requireRole`/`requireDepartmentAdmin`/`requireSuperAdmin`; audit table in `docs/security/SEC-011-013-014-017.md` enumerates all; spot-read confirmed for apply/import/admin/super-admin actions | code review of the action inventory; unit suite green | Live re-test in staging with the 5 roles | Low |
| B-1 | IDOR — private files (`/api/files/[id]`) | **PASS** | `decideFileAccess` decides from session + DB; owner / active-admin-of-current-dept / super-admin only; deleted, expired, roster-import, unreferenced → denied; **all outcomes 404** so ids can't be probed. Integration test with real rows: Student B's IT admin → no; revoked CSE admin → no | executed `stored-files.integration.test.ts` | — | None |
| B-2 | Cross-department read/edit of students & applications | **PARTIAL/PASS** | dept-scoped queries resolve department **server-side** (`requireDepartmentAdmin().department.id`), never from the request; `apply-to-drive` loads only `departmentConfigs where departmentId = student's own`; roster/file cross-dept denial proven by integration tests | file & roster paths executed; other dept actions code-verified | Live re-test with two admin accounts | Low |
| B-3 | Path traversal on file id | **PASS** | `/api/files/../etc/passwd` normalises and is gated (`307`); route also enforces `^[a-z0-9]{20,40}$` before any lookup | `curl` | — | None |
| F-1 | File type/extension/MIME spoofing, SVG, oversized, HTML-as-PDF | **PASS** | DB integration test "refuses a type outside the allowlist, a bad size or hash" passed; type detected **from bytes** at upload, stored, and re-sent with `X-Content-Type-Options: nosniff` + restrictive per-file CSP; images served `sandbox`, non-images `default-src 'none'` | executed `stored-files.integration.test.ts` + route code | Confirm real magic-byte sniffing on the upload path in staging with real Blob | Low |
| F-2 | Direct/known/expired Blob URL, cross-user, URL guessing | **PARTIAL** | no storage URL is ever issued to the client; every read goes through the authorised route; keys are random (`refuses a predictable or foreign storage key` test passed) | route + integration test | Confirm the private Blob store is truly private in Vercel (C-4) | Depends on Blob store config |
| X-1 | Stored XSS (names, company, JD, announcements, skills, projects, profile URLs) | **PARTIAL** | no `dangerouslySetInnerHTML` in the app (React auto-escapes); user URLs pass `safeHttpUrl` (parse + http/https allowlist) at **store and render**; `safe-url` unit tests + `unsafe-url-cleanup` integration test (cleans stored `javascript:`/`data:`) passed | executed unit + integration tests | Enforce the full CSP (X-2) as a backstop | Low while output-encoding holds; no CSP backstop yet |
| X-2 | CSP blocks unexpected script | **PARTIAL/FAIL-of-intent** | the full nonce+`strict-dynamic` policy is served **Report-Only**; only `frame-ancestors 'none'; base-uri 'self'; object-src 'none'` is **enforced**. So `script-src` does **not** block at runtime yet | live header capture on `/` and API | Complete SEC-005/Unit-05: review CSP reports, then move the policy to enforcing `Content-Security-Policy` | Medium — a stored-XSS bug would not be contained by CSP today |
| RL-1 | Rate limiting: 429 + Retry-After | **PASS** | `application` policy (12/h): exactly 12 allowed, 13th+ → `RateLimitError` with `retryAfter`; `rateLimitResponse` returns `429` + `Retry-After`; atomic Postgres upsert | executed against local DB | — | None |
| RL-2 | No bypass by changing client identifier | **PASS** | key derived server-side from `x-vercel-forwarded-for` (not client `x-forwarded-for`) and/or authenticated user id; same-key retries stayed blocked 3/3 after the limit | executed | — | Correct only if Vercel sets `x-vercel-forwarded-for` (it does on Vercel); confirm not deployed behind a proxy that lets clients spoof it |
| BL-1 | Apply after deadline | **PASS** | `getDriveStatus(drive) !== "open"` → refused, server-side, independent of the listing | code + DB window constraint `Drive_application_window_order` (integration test passed) | — | None |
| BL-2 | Apply twice | **PASS** | pre-check + `@@unique(studentId, driveId)` + `P2002` handled | integration unique-constraint tests; code | — | None |
| BL-3 | Apply while placed | **PASS** | `evaluateStanding` returns `PLACED` and stops before the drive is even loaded | code; `placement-exclusion` unit tests green | — | None |
| BL-4 | Modify / withdraw a submitted application | **PASS** | no student write path except insert; DB trigger `DriveApplication_submission_immutable` refuses edits to submitted columns; `A selection is final` on SELECTED | executed DB attack (blocked) + integration test | — | None |
| BL-5 | Create Super Admin / change role / change department | **PARTIAL** | no client-callable "change role" action exists; `assignDepartmentAdmin`, `changeAdminDepartment`, `deactivate/reactivate` all `requireSuperAdmin`; promotion to SUPER_ADMIN is a server-side script only | action inventory + code | Live re-test with a DEPT_ADMIN session attempting these | Low |
| BL-6 | Publish another department's drive / modify locked drive | **PARTIAL** | drive actions gate on `requireDepartmentAdmin` and scope to the caller's department; cancellation/lifecycle checks in `20260925000001_drive_cancellation_checks` | code + migration | Live re-test | Low |
| W-1 | Webhook signature rejection | **PASS** | missing sig `400`; bad svix sig `400`; bad JSON `400`; never `200` | `curl` | — | None |
| W-2 | Webhook idempotency / duplicate / modified / retry | **PASS** | `claimWebhookDelivery`: PK insert (dup → claim path), **body-hash mismatch → rejected** (modified replay), `PROCESSED` → skipped, stale-lease compare-and-set for retries; integration "replayed user.deleted changes nothing", "user.deleted twice → deactivated once" passed | executed integration tests + code | — | None |
| W-3 | Old-timestamp replay | **PARTIAL** | svix verifies timestamp within its own tolerance; not independently exercised here | code (svix) | Confirm svix tolerance / add explicit timestamp check if required | Low |
| H-1 | Security headers (CSP, XFO, frame-ancestors, XCTO, Referrer-Policy, Permissions-Policy, HSTS) | **PASS (with caveats)** | live capture: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, full `Permissions-Policy`, `Strict-Transport-Security: max-age=63072000`, `X-Powered-By` absent | `curl -D-` on `/` and API | HSTS has **no `includeSubDomains`/`preload`** (deliberate, documented); CSP is report-only (X-2) | see X-2; HSTS scope is a conscious choice |
| DB-1 | AuditLog cannot UPDATE/DELETE/TRUNCATE | **PASS** | trigger `AuditLog_no_update_or_delete` + `_no_truncate` raise; executed as the table-owner role: UPDATE, DELETE, TRUNCATE all refused; `session_replication_role` change denied to the role | executed SQL attacks | Ensure the **runtime** role is not the table owner (C-3) | Owner/superuser can disable triggers — mitigated only by role separation at deploy |
| DB-2 | Snapshot / placement / stage-history immutable | **PASS** | triggers refuse UPDATE on `DriveApplicationSnapshot`, `StudentPlacement` (one revocation allowed), `ApplicationStageEvent`, `RecruitmentStage`; executed edits all blocked | executed SQL + integration tests | — | Same owner caveat as DB-1 |
| DB-3 | Deactivation preserves history; no dangerous cascade | **PASS** | `Student→User`, `DriveApplication→Student/Drive/Department` are `RESTRICT`; deleting a user/student/dept with history is refused; cascades exist only on owned child rows (e.g. `StudentSkill→Student`) | executed SQL; integration `SEC-010` tests passed | — | None |
| DB-4 | Unique business constraints | **PASS** | verified present: `DriveApplication(studentId,driveId)`, `StudentPlacement(applicationId)`, `User(email)`+`lower(email)`, `Student(misNumber/prnNumber/rollNumber/userId)`, `Skill(normalizedName,skillType)`, `Notification(userId,dedupeKey)`, `WebhookDelivery(id)`, etc. | schema/DB inspection | — | None |
| DB-5 | Transaction behaviour | **PASS** | apply-to-drive writes application+snapshot+events+audit in one `$transaction`; rate-limit and webhook claims are single atomic statements | code + executed rate-limit test | — | None |
| DEP-1 | Dependency vulnerabilities | **PASS** | `npm audit` on the committed lockfile: **0** (info/low/mod/high/critical all 0) across 651 deps | executed | Keep `xlsx` current (see DEP-2) | None known today |
| DEP-2 | `xlsx` provenance | **PARTIAL** | pinned to the SheetJS **CDN** tarball `xlsx-0.20.3` (npm's `xlsx` is stale and had prototype-pollution/ReDoS historically). CDN 0.20.3 is the fixed line, but it is **outside `npm audit`'s advisory coverage** and the CDN host is blocked here so integrity couldn't be re-fetched | lockfile inspection | Keep tracking SheetJS releases manually; document the CDN pin | Low; manual tracking required |
| DAST-1 | OWASP ZAP / Burp active scan | **UNVERIFIED** | ZAP image unavailable (proxy `403`/`429`); Burp not present | manual DAST-equivalent done (A/B/F/H/W rows) | Run ZAP against real staging | Automated scanner coverage not done |
| C-1..C-4 | Clerk / Vercel / Neon / Blob cloud config | **UNVERIFIED** | no dashboard access | — | Manual checklist below | Unknown until checked |

---

## 1. Blocking security issues (must fix before production)

**None proven in this pass.** Every attack that ran was correctly refused. The
one caveat that could rise to blocking depending on your threat model:

- **X-2 — CSP is Report-Only.** The nonce/`strict-dynamic` policy that would
  actually stop injected script is not enforced; only frame/base/object
  directives are. If any stored-XSS vector slipped past output-encoding, CSP
  would not contain it today. Treat completing Security Unit 05 (move CSP to
  enforcing) as release-blocking if the app renders any third-party or
  rich-text content to other users.

## 2. High-risk issues

- **DB-1 owner/trigger caveat (C-3).** The append-only and immutability
  guarantees are enforced by triggers, which a table **owner** or superuser can
  disable. They hold only if the **runtime** database role is a least-privilege
  role that does **not** own the tables and cannot run DDL. This is documented
  as *not yet established* (`docs/security/SEC-018-019.md`). Verify the Neon
  runtime role before trusting the audit log in production.

## 3. Medium-risk issues

- **X-2** CSP not enforced (above).
- **A-3 follow-up** the role fallback adds a Clerk API call per protected
  request until the session-token `publicMetadata` claim is enabled in the
  Clerk dashboard. Enable it (see C-1); functionally fine, but it's latency and
  a Clerk rate-limit surface.
- **RL-2** rate-limit identity trusts `x-vercel-forwarded-for`. Correct on
  Vercel; verify the production edge actually sets it and clients can't.

## 4. Low-risk issues

- **HSTS** has no `includeSubDomains`/`preload` (deliberate, documented).
- **DEP-2** `xlsx` from the SheetJS CDN is outside `npm audit`; track manually.
- **W-3** old-timestamp replay relies on svix's own tolerance; confirm it meets
  your policy.

## 5. Cloud configuration still requiring manual verification

- **C-1 Clerk:** email verification required at sign-up; session lifetime +
  inactivity timeout; allowed redirect origins; OAuth providers (no
  unverified-email providers); **session token customised with
  `{"publicMetadata": "{{user.public_metadata}}"}`**; `<UserProfile>`
  self-deletion disabled.
- **C-2 Vercel:** Production/Preview/Development env separation; secrets set per
  environment; Preview protection on; HTTPS + HSTS at the edge; `CRON_SECRET`
  set and the cleanup cron authenticated.
- **C-3 Neon:** runtime role is least-privilege (DML only, not table owner, no
  DDL); IP allow-list; backups + PITR enabled; connection over TLS; no shared
  prod/test endpoint.
- **C-4 Vercel Blob:** the private store is genuinely private (no public
  fallback); no client ever receives a storage URL; keys unguessable
  (confirmed random in code/tests).

## 6. DAST findings

Automated ZAP/Burp not run (tooling blocked by the sandbox's egress). The
manual DAST-equivalent pass against the running production build found **no
issue**: no unauthenticated data access, no source/config file exposure
(`/.env`, `/.git/config`, `/package.json`, `/prisma/schema.prisma` all
redirect), no info leak on malformed input (uniform `400`), correct security
headers, webhook signature enforced. Re-run ZAP against real staging before
sign-off.

## 7. Dependency findings

`npm audit`: **0 advisories** (651 packages). Everything is a recent minor:
Next 15.5, Clerk 6.39, Prisma 6.19, React 18.3, Zod 3.25. `xlsx` is CDN-pinned
(DEP-2). No runtime-exploitable, build-only, or dev-only advisory was reported.

## 8. Final production-readiness checklist

- [x] Build succeeds (`next build`) and serves
- [x] Migrations apply cleanly, no schema drift
- [x] Unit + integration suites green (3 stale integration tests, non-security — see appendix)
- [x] Unauthenticated attack surface closed
- [x] DB append-only / immutability / RESTRICT enforced
- [x] Rate limiting enforces + no identifier bypass
- [x] Webhook signature + idempotency
- [x] Security headers present; `npm audit` clean
- [ ] **CSP moved from Report-Only to enforced** (X-2)
- [ ] **Neon least-privilege runtime role** established and verified (C-3)
- [ ] **Clerk / Vercel / Blob dashboards** verified (C-1, C-2, C-4)
- [ ] **Authenticated cross-role/cross-dept re-test** in staging with 5 real accounts (R-1, R-2, B-2, BL-5, BL-6)
- [ ] **ZAP** run against staging (DAST-1)

**Verdict:** **Not certifiable as production-ready yet.** No blocking
vulnerability was demonstrated, and the enforced controls are strong, but two
high/medium items (CSP enforcement, Neon runtime-role separation) and all
cloud-config + authenticated-DAST items remain unverified. Production-ready is
appropriate only after the unchecked boxes above are closed — none of which can
be done from this sandbox.

---

## Appendix — the 3 failing integration tests (not security regressions)

1. `student-directory … status buttons` and `… batch filter` —
   `TypeError: Cannot read properties of undefined (reading 'id')` at
   `get-department-students.ts:72` (`limitAction(..., user.id, department.id)`).
   The test's `vi.mock` of `requireDepartmentAdmin` returns `{ department }`
   but **no `user`**, so `user.id` throws. The production code is correct; the
   **mock is stale** (missing `user`). Test-only fix.
2. `user-deactivation … refuses to delete a User who still has a student record`
   — expected the FK error to name `Student_userId_fkey`, but the delete is
   refused earlier by `AuditLog_userId_fkey` (the user has audit rows too).
   The security property (User with history cannot be deleted) **still holds**;
   the assertion just matches the wrong constraint name. Test-only fix.

Both are stale tests, not app defects. Fixing them is optional and outside the
"no app changes" scope of this pass; flag for the team.
