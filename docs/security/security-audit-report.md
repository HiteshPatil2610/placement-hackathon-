# CampusHire — Pre-Production Security Discovery Audit

- **Date:** 2026-09-26
- **Branch audited:** `test` (working tree includes uncommitted styling changes; none affect security paths)
- **Method:** static source review of every route handler, every `"use server"` module, middleware, auth/blob helpers, Prisma schema and migrations, plus `npm audit --omit=dev` and a secrets scan. Nothing was executed against a running app or database, and no code, packages, database or configuration was changed.
- **Stack as found:** Next.js 15.5.25, React 18.3.1, @clerk/nextjs 6.39.6, Prisma 6.19.3, @vercel/blob 2.8.0, zod 3.25.76, xlsx 0.18.5, svix 2.3.0.

---

## 1. Executive Security Summary

CampusHire's server side is written defensively, well above average for an app at this stage. Every server action and route handler re-resolves the caller from the Clerk session and the database. Department scope comes from the session, never from the request. "Not found" and "not yours" return the same response. Application submission, snapshots, stage history, placements, pipeline versions and drops are protected by **database triggers and unique indexes**, not only by application code. No IDOR, cross-department read, SQL injection or mass-assignment path was found in the code reviewed.

The blockers are in the places where the app hands trust to something outside its own checks:

| # | Blocker | Severity |
|---|---|---|
| SEC-001 | A student can store a `javascript:` LinkedIn/GitHub URL. Admins get it as a clickable link, which is stored XSS against Department Admins and the Super Admin. | HIGH |
| SEC-002 | `getOrCreateUser` re-points an existing `User` row, including a SUPER_ADMIN row, to any new Clerk account with the same email. Deleting an admin in Clerk does not delete that row. | HIGH |
| SEC-003 | Marksheets, grade cards, certificates, photos and imported rosters are **public, permanent, unauthenticated** Blob URLs. | HIGH |
| SEC-004 | Eligibility is decided on **self-reported** CGPA, backlogs and percentages. Nothing is verified. | HIGH (business logic) |
| SEC-005 | No rate limiting exists anywhere. | MEDIUM |
| SEC-006 | No security headers (CSP, frame protection, nosniff, referrer policy). | MEDIUM |

No CRITICAL finding was confirmed from source alone. SEC-002 becomes CRITICAL if the production Clerk instance allows sign-up without verifying the email address (see §31 of the checklist).

---

## 2. Complete Attack Surface Map

### 2.1 Route handlers (`app/api`)

| Route | Method | Auth | Role | Dept scope | User input | DB | File | External | Sensitive |
|---|---|---|---|---|---|---|---|---|---|
| `/api/webhooks/clerk` | POST | Svix signature | — | — | Clerk event body | write User / DeptAdmin / Invitation | — | Clerk API | **Yes** |
| `/api/students/profile-photo` | POST | Clerk | STUDENT (`requireStudent`) | own | file | read | Blob put (public) | Vercel Blob | Yes |
| `/api/students/documents` | POST | Clerk | STUDENT | own | file, `kind` (allowlist) | read | Blob put (public) | Vercel Blob | **Yes** |
| `/api/admin/drives/logo` | POST | Clerk | DEPT_ADMIN (active) / SUPER_ADMIN | — | file | read | Blob put (public) | Vercel Blob | Low |
| `/api/admin/students/import` | POST | Clerk | DEPT_ADMIN (`requireDepartmentAdmin`) | session dept | xlsx/csv file | read | Blob put (public) + xlsx parse | Vercel Blob | **Yes** |
| `/api/admin/students/import/template` | GET | Clerk | DEPT_ADMIN | session dept | — | — | generated xlsx | — | Low |

### 2.2 Middleware (`middleware.ts`)

- Public: `/`, `/sign-in*`, `/sign-up*`, `/accept-invitation*`, `/api/webhooks*`.
- All other matched routes require a Clerk session.
- Role routing reads `sessionClaims.publicMetadata.role`, which needs the Clerk session-token customization in `docs/setup/CLERK_SETUP.md` §6. **If the claim is absent the request is allowed through** (`middleware.ts:45-49`).
- `/audit-logs` and `/notifications` fall outside the role matchers. Their pages and layout check server-side.

### 2.3 Server actions (86 `"use server"` modules)

Every exported action was checked for a session-derived auth call. All call `requireAuth` / `requireRole` / `requireStudent` / `requireDepartmentAdmin` / `requireSuperAdmin` / `requireAnyRole`, directly or through a local helper (`authorContext`, `resolveActor`, `mayManage`). Two exceptions:

| Export | Auth | Note |
|---|---|---|
| `features/students/actions/registration.ts:203` `getActiveDepartments` | none | Returns active department id/name/code. Low sensitivity. |
| `features/notifications/actions/send-deadline-reminder.ts:40` `fanOutDeadlineReminder` | none | Internal fan-out exported from a `"use server"` file. See SEC-017. |

Grouped inventory (auth helper in brackets):

- **Student self-service** [requireStudent]: profile personal/academic/semester-marks/skills/projects/experience/certifications/preferences/photo/sync-collections, `setMyPlacementOptIn`, `applyToDrive`, `getEligibleDrives`, `searchSkills`. `createStudent` uses requireRole STUDENT.
- **Department admin** [requireDepartmentAdmin, active admin plus active department]: drive form (`postDrive`/`saveDrive`), `saveDriveDepartmentConfig`, `publishDepartmentDrive`, `setDepartmentDriveStatus`, `cancelDepartmentDrive`, pipeline draft/propose, `updateApplicationStage`, bulk stage move, `recordManualPlacement`, `dropStudent`/`undoStudentDrop`, `addStudentManual`, `commitImport`, `reviewAccessRequest`, `setStudentPlacementOptIn`, `sendDeadlineReminder`, `saveDepartmentSettings`, skill approve/reject, and every department query.
- **Super admin** [requireSuperAdmin]: departments CRUD, admin invitations/assignment/status, master drive (permissions, pipeline, deadline extension, reminders, status, assign/unassign, cancel), `reviewPipelineChange`, `setPipelineAsSuperAdmin`, institution settings, audit logs, notification dispatch retry, global students/placements/reports, academic cutover.
- **Shared** [requireAnyRole / requireAuth plus a per-role branch]: announcements, exports, `revokePlacement`, `getStudentDetailForAdmin`, `getStudentAcademicRecord`, `getStudentPlacements`, `getApplicationRecord`, notifications (read, mark-read, preferences).

### 2.4 Pages and dynamic routes

`[id]` routes: `admin-dashboard/drives/[id]` (+`/edit`, `/applications`), `admin-dashboard/announcements/[id]`, `student-dashboard/drives/[id]`, `student-dashboard/announcements/[id]`, `super-admin-dashboard/drives/[id]/applications`, `super-admin-dashboard/departments/[id]`, `super-admin-dashboard/announcements/[id]`. Each resolves its id through a query that re-checks role and scope. Route-group layouts check only `userId` (the admin layout also checks for revoked access). They do **not** check role.

### 2.5 Third parties

- Clerk: auth, invitations, metadata, webhooks.
- Vercel Blob: all uploads, `access: "public"`.
- Neon Postgres.
- No email provider, no AI or LLM calls (the `ai-analyzer` page is static), no payment provider, no outbound fetch except `commitImport` → Blob.

---

## 3. Authentication Findings

- **Verified:** every data path authenticates server-side through `auth()` → `User` row. Roles come from the DB `User.role`, never from Clerk metadata or the client (`lib/auth.ts:208-239`).
- **Verified:** no action accepts a `userId` from the client. Student identity always comes from `requireStudent()` (`Student.userId = session user`).
- **SEC-002 (HIGH):** email-based re-linking of an existing `User` row to a new Clerk identity (`lib/auth.ts:114-123`).
- **SEC-011 (LOW):** middleware fails open when the role claim is missing. Currently harmless, because every page and action re-checks.
- **Needs production verification:** Clerk session lifetime and inactivity timeout, email-verification-required at sign-up, allowed `redirect_url` origins, whether users may delete their own account from `<UserProfile/>` (feeds SEC-010).
- **Disabled department admins** are refused on every department path (`requireDepartmentAdmin` checks `status` and `department.isActive`), and the admin layout redirects them to `/access-revoked`. **A Super Admin has no in-app disable state.** Removal relies on Clerk, which is how SEC-002 happens.

## 4. Authorization Findings

Authorization matrix as **implemented** (verified in code):

| Operation | Student | Dept Admin | Super Admin |
|---|---|---|---|
| View own profile | ✅ own | — | — |
| Modify own profile | ✅ own (incl. CGPA/backlogs, see SEC-004) | — | — |
| View another student | ❌ | ✅ own dept only | ✅ all |
| Modify another student (drop, placement, opt-in lock) | ❌ | ✅ own dept only | revoke placement only |
| View department drives | published + own dept only | own dept / assigned central | all |
| Create department drive | ❌ | ✅ own dept (origin forced server-side) | central only |
| Publish department drive | ❌ | ✅ own instance, readiness-gated | ❌ (controls via extension/cancel) |
| Configure assigned drive | ❌ | ✅ own instance, locked fields refused | edit permissions |
| Create master drive | ❌ | ❌ | ✅ |
| Assign departments | ❌ | ❌ | ✅ |
| View applications | own only | own-dept applicants on drives they run | all |
| Modify application | ❌ (insert only) | ✅ stage/status, own dept | ❌ |
| Manage recruitment stages | ❌ | draft pre-publish, propose post-publish | approve / set directly |
| Mark student selected | ❌ | ✅ own dept, OFFER stage only, one at a time | ❌ |
| Manage admins / invitations | ❌ | ❌ | ✅ (DEPT_ADMIN role only) |
| View audit logs | ❌ | own-dept drive activity (derived) | ✅ |
| Approve/reject skill requests | ❌ | ✅ **all departments** (SEC-013) | ❌ |

No path where the UI is the only protection was found.

## 5. IDOR / BOLA Findings

Every id-taking read or write that was reviewed loads the row, then compares ownership (`userId`), department (`departmentId`), or drive participation before acting. Unauthorized requests get the same answer as a missing row. Checked:

- `getApplicationRecord`, `getStudentDetailForAdmin`, `getStudentPlacements`, `getStudentAcademicRecord`, `revokePlacement`, `dropStudent`, `moveApplication`, bulk move (ids re-queried inside dept and drive), `markNotificationRead` (`updateMany where {id, userId}`), certification/project/experience update and remove, announcements (`canManageAnnouncement`), `exportDriveDataset`, `getDriveDetail`, `sendDeadlineReminder` (keyed on `(driveId, sessionDept)`), `saveDriveDepartmentConfig` (keyed on the session department).

**No IDOR found in code.** Blob URLs are the exception: they are bearer URLs with no authorization at all (SEC-003).

## 6. Cross-Department Isolation Findings

- **Verified:** department-admin reads and writes take `departmentId` from `requireDepartmentAdmin()`. Where a request carries a `departmentId`, it is ignored for dept admins (`exportDriveDataset`, `saveAnnouncement`) or keyed through the session (`saveDriveDepartmentConfig`).
- **Verified:** raw-SQL dashboards bind `deptId` as a parameter.
- **SEC-013 (LOW):** the skill moderation queue is institution-wide by design. A Dept A admin rejecting a pending skill deletes it from Dept B students' profiles, which can change their SKILL-rule eligibility.
- **Needs authenticated testing:** two department-admin accounts in different departments, replaying every action with the other department's ids (§30).

## 7. Server Action Findings

- Auth is present on all action exports (§2.3).
- Input is zod-validated almost everywhere. Unknown keys are stripped (zod default), and writes map fields explicitly, so over-posting found no path.
- **SEC-008 (MEDIUM):** raw `error.message` is returned to the client from student profile actions and upload routes.
- **SEC-017 (LOW):** an internal helper is exported from a `"use server"` module without auth.
- **SEC-012 (LOW):** several free-text fields have no `.max()`.
- Framework protection: Next.js 15 server actions are POST-only, check `Origin` against `Host`, and use non-deterministic, unguessable action ids with unused actions tree-shaken from the client.

## 8. API Findings

- All five non-webhook handlers authenticate and authorize before touching the body.
- The request body is fully buffered by `request.formData()` **before** size checks. The platform limit (≈4.5 MB on Vercel functions) is the only cap. Low risk.
- Responses return only `{success, url|error}`. The import preview returns parsed rows of the admin's own upload.
- Content type is not asserted (`multipart/form-data`). Harmless: `formData()` throws, and the error is caught as a 500.

## 9. Rate Limiting Findings

**None exists** (no limiter in code, middleware or dependencies). See SEC-005 for the ranked list.

## 10. Input Validation Findings

- Zod everywhere, with a server-side re-parse. Enums use `z.enum`/allowlists. Ids are strings (not cuid-validated; harmless with Prisma).
- **SEC-001:** `z.string().url()` accepts `javascript:` and `data:` (verified: `z.string().url().safeParse("javascript:alert(1)").success === true`). Affected: `linkedinUrl`, `githubUrl`, `portfolioUrl`, `projectUrl`, `credentialUrl`, document URLs, `photoUrl`, `companyLogoUrl`.
- Drive links (`jobDescriptionUrl`, `pptLink`, `externalApplyUrl`) are safe: `optionalUrl` prefixes `https://` to anything that is not `http(s)` (`features/drives/schemas/drive-core.ts:19-29`).
- Application submission links are safe: `http(s)` only (`features/applications/utils/validate-submission.ts:50-55`).
- **SEC-012:** length limits are missing on some profile text fields (`profile.ts`: 26 string fields, 11 `.max()`), and on registration `name`.

## 11. XSS Findings

- No `dangerouslySetInnerHTML` anywhere. The announcement renderer builds React nodes and links only `http(s)` (`features/announcements/domain/render-rich-text.tsx`).
- **SEC-001 (HIGH):** `components/admin/students/student-details-dialog.tsx:553,570` render `href={student.linkedinUrl}` / `{student.githubUrl}` raw. React 18.3.1 does **not** block `javascript:` hrefs (React 19 does). `student-profile-sections.tsx` already uses a safe `SafeLink` (`/^https?:\/\//`), so this is an inconsistency, not a missing pattern.
- Stored content on the Blob origin: see SEC-007 (different origin from the app, so no session theft).

## 12. CSRF Findings

- Mutations are server actions (Next.js checks Origin vs Host and only accepts POST) and multipart route handlers.
- Clerk session cookies are `SameSite=Lax`, and the short-lived `__session` is refreshed by Clerk's frontend.
- Cross-site `POST multipart/form-data` to `/api/*` sends Lax cookies only on top-level navigations, not on `fetch`. A form auto-submit is a top-level POST, and **Lax does not attach cookies to cross-site POSTs**. The upload routes are therefore not CSRF-exploitable. They have no Origin check of their own, though. Recommended as defense in depth (LOW, folded into SEC-006).
- **Clickjacking:** no frame protection. See SEC-006.

## 13. File Upload Findings

SEC-003 (public storage) and SEC-007 (type trust). Summary per upload:

| Upload | Size | Type check | Extension | Path | Access | Old file deleted on replace |
|---|---|---|---|---|---|---|
| Profile photo | 5 MB | client MIME (jpeg/png/webp) | **client filename** | `profile-photos/{studentId}-{ms}.{ext}` | public | ❌ |
| Student documents | 5 MB | client MIME (pdf/jpeg/png/webp) | **client filename** | `student-documents/{studentId}/{kind}-{ms}.{ext}` | public | ❌ |
| Company logo | 2 MB | client MIME, SVG excluded | **client filename** | `company-logos/{userId}-{ms}.{ext}` | public | ❌ |
| Announcement attachment | 5 MB | client MIME | **client filename** | `announcements/{userId}/{ms}.{ext}` | public | ❌ |
| Roster import | 5 MB | extension allowlist | allowlisted | `imports/{userId}-{ms}.{ext}` | public | only after a successful commit or a parse failure |

- Path traversal: not possible. Paths are server-built, and the only client-supplied part is the text after the last `.`.
- Ownership on upload: yes, from the session.
- Ownership on download: **none**. Anyone with the URL can fetch the file.
- Magic bytes: not checked anywhere.

## 14. Storage Findings

- `BLOB_READ_WRITE_TOKEN` is server-only (`lib/env.ts`, no `NEXT_PUBLIC_`). Not found in client code.
- Every blob is `access: "public"`. With `@vercel/blob` ≥ 1.0 `addRandomSuffix` defaults to **false**, so URLs are the deterministic paths above. The store hostname is visible to every student through logo URLs. **Verify** against the stored URLs in production.
- Stored document URLs accept any URL (`documentUrl = z.string().url()`), so a student can point a "marksheet" at an external site. Rendering is `http(s)`-only via `SafeLink`, so the risk is phishing, not XSS.

## 15. Application Security Findings

Verified in `applyToDrive` and the DB triggers:

- Ownership comes from the session.
- Standing checks run first: approved, not placed, opted in.
- The department's instance must be `PUBLISHED`, and the master must not be ARCHIVED or CANCELLED.
- Eligibility is re-evaluated server-side from DB rows. The window is checked with `getDriveStatus`. Duplicates are refused in code and by the `(studentId, driveId)` unique index.
- The form is rebuilt from the DB. Read-only values come from the profile.
- Consent is checked against the current declaration version.
- Application, snapshot and audit row are written in one transaction.
- The `drive_application_submission_immutable` trigger freezes submitted columns and makes SELECTED final.
- No student write path exists after submission, and WITHDRAWN is unreachable.

Weak point: the *inputs* to eligibility are student-controlled (SEC-004).

## 16. Drive Security Findings

- The origin (`isCentralDrive`, `departmentId`) is set from the session role, never from the form (`.strict()` schema). A CHECK ties central ⇔ no owning department.
- Lifecycle transitions go through `domain/drive-lifecycle.ts`. Publishing is gated on readiness. Locked fields are refused server-side (`findLockedOverrideAttempts`). Cancellation needs a reason, and CHECKs enforce the columns.
- No unlock path exists.
- **Needs authenticated testing:** illegal transitions (`PUBLISHED→ASSIGNED`, `CLOSED→PUBLISHED`, `ARCHIVED→*`) sent directly to `setDepartmentDriveStatus` / `setMasterDriveStatus`. The code routes them through a transition table, but no test was run.

## 17. Eligibility Security Findings

- **Verified:** eligibility is computed server-side from DB rows. No request value is evaluated (`toEligibilitySubject`). The department is taken from `Student.departmentId`. Batch comes from `expectedPassoutYear`, and a student cannot change it (it is set by import, registration match, or admin drop).
- **SEC-004 (HIGH):** those DB rows (`currentCGPA`, `activeBacklogs`, `pastBacklogCount`, 10th/12th/diploma %, `SemesterMark.sgpa`) are written by the student through `updateAcademicInfo` / `updateSemesterMarks`. `SemesterMark.isVerified` exists but **nothing ever sets it true**.

## 18. Placement Security Findings

- **Verified:** only a department admin creates placements, for own-dept applicants, and SELECTED only at an OFFER stage, one at a time (bulk refuses it).
- `StudentPlacement_applicationId_key` unique prevents a double placement from concurrent SELECTs.
- The `StudentPlacement_history` trigger allows only a one-time revocation with a reason ≥ 5 characters. Revoke uses compare-and-set.
- The package and company are copied from the drive server-side, never from the request.
- **SEC-014 (LOW):** a stage move is read-then-write without compare-and-set on `status`/`currentStageId`. Two admins acting at once get last-writer-wins, and the stage event's `fromStatus` can disagree with reality. REJECTED is reversible by design, so this is an integrity/audit issue, not an authorization bypass.

## 19. Admin Invitation Findings

- **Verified:** only the Super Admin invites (`requireSuperAdmin`). Invitations can only grant `DEPT_ADMIN`; the role is hard-coded in the action, and **no code path creates a SUPER_ADMIN**.
- The department is chosen by the Super Admin and must be active.
- Clerk generates the token (entropy, expiry, one-time use). The app also enforces its own expiry.
- Acceptance trusts only `publicMetadata` set server-side (users cannot write `publicMetadata`) **and** a matching open `AdminInvitation` row for that email and department.
- A compare-and-set claim prevents double acceptance. A partial unique index allows one pending invitation per email. Revoke and resend exist and are audited.
- Brute force is not applicable: acceptance is by Clerk ticket, not a guessable code.

## 20. Webhook Findings

- Svix signature verified. Svix enforces a ±5 min timestamp tolerance. The secret is required, or the handler returns 500.
- The body is re-serialized (`JSON.stringify(await req.json())`) before verification. That works only while key order and number formatting survive the round trip. Svix recommends verifying the **raw** text (`await req.text()`). Reliability risk, LOW.
- No `svix-id` dedupe. Handlers are mostly idempotent (upsert, invitation compare-and-set). `user.deleted` is not; see SEC-010.
- All processing errors return 200, so Clerk never retries and a failed `user.created`/`user.deleted` is lost silently (SEC-010).

## 21. Notification Findings

- **Verified:** notification reads and writes are keyed by the session `userId`. Students cannot create notifications.
- Announcements: the author scope is decided server-side. A dept admin's department is forced, audiences are allowlisted, and URGENT is super-admin only. Recipients resolve from targeting rules.
- `(userId, dedupeKey)` unique plus per-day dispatch keys limit spam from reminders.
- No limit on announcement **publishes** per admin (SEC-005).

## 22. Export / Download Findings

- **Verified:** the export department comes from the session for dept admins. The drive must be one they run. Columns are allowlisted per role. The row cap is `MAX_EXPORT_ROWS`, refused rather than truncated. Every export is audited with row and column counts. CSV formula injection is defused (`lib/csv-format.ts`).
- No rate limit on repeated exports (SEC-005).

## 23. Secret Management Findings

- `.env`, `.env.local`, `.env.integration.local` exist locally and are **gitignored**. **No `.env` file has ever been committed** (`git log --all -- .env .env.local` is empty).
- Flagged matches in tracked files are all placeholders (checked by masking): `.env.example:36,39`, `docs/setup/CLERK_SETUP.md:82-84`, `docs/setup/NEON_SETUP.md:145,171`.
- **No secret found in tracked files or history.**
- Only `NEXT_PUBLIC_CLERK_*` and `NEXT_PUBLIC_APP_URL` are public, all non-secret.
- `CLERK_WEBHOOK_SECRET` and `BLOB_READ_WRITE_TOKEN` are optional in `lib/env.ts`. Production should make them required (LOW).
- **SEC-020 (LOW):** `backups/CampuHire_2026-09-17_08-29-26.dump` is a real database dump on the workstation. Gitignored.

| Variable | Class |
|---|---|
| DATABASE_URL, DATABASE_URL_UNPOOLED | SECRET |
| CLERK_SECRET_KEY, CLERK_WEBHOOK_SECRET | SECRET |
| BLOB_READ_WRITE_TOKEN | SECRET |
| SUPPORT_CONTACT_EMAIL | PRIVATE |
| NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, NEXT_PUBLIC_CLERK_*_URL, NEXT_PUBLIC_APP_URL | PUBLIC |

## 24. Database Findings

Strong:
- FKs and uniques for apply-once, one snapshot per application, one placement per application, one active pipeline, one pending invitation per email, and one pending pipeline request.
- CHECKs on drive windows, cancellation, eligibility-rule shape, and form-field keys.
- Immutability triggers on snapshots, submitted application columns, placements, stage events, pipeline versions and stages, drops, and cutovers.
- `DriveApplication.drive` and `Student.department` are `Restrict`.

Weak:
- `Student.user` is **Cascade**, as are `DriveApplication.student`, `Snapshot.application`, `StageEvent.application` and `StudentPlacement.student`. Deleting a `User` destroys application history. It is stopped today only because `AuditLog.user` is `Restrict` (SEC-010).
- `AuditLog` has no immutability trigger, unlike every other history table (SEC-018).
- SQL: every `$queryRaw` is a tagged template with bound parameters. `Prisma.raw` is used only with constant helper output (`placedStudentSql`, `eligiblePoolSql`, `openApplicationSql` with literal aliases). **No SQL injection.**

## 25. Dependency Findings

`npm audit --omit=dev`: 5 high, 1 moderate, 0 critical.

| Package | Version | Severity | Affected functionality | Remediation |
|---|---|---|---|---|
| **xlsx** | 0.18.5 | HIGH (prototype pollution GHSA-4r6h-8v6p-xvw6, ReDoS GHSA-5pgg-2g8v-p4x9) | server-side parsing of uploaded rosters (`parse-import-file.ts:62`) | SEC-009: move to SheetJS ≥ 0.20.2 from the SheetJS CDN (the npm package is frozen), or parse CSV only / use `exceljs` |
| prisma / @prisma/config → deepmerge-ts | 6.19.3 | HIGH (stack exhaustion) | CLI config loading (build/migrate time), not request path | upgrade when Prisma ships a fix; low runtime risk |
| next → postcss | 15.5.25 | moderate (via postcss ≤ 8.5.22) | build-time CSS processing | track Next 15.5.x patch; low runtime risk |

- Next.js 15.5.25 is past the middleware-bypass fix (CVE-2025-29927, fixed in 15.2.3).
- Install scripts exist only in expected packages: `@clerk/shared`, `@prisma/*`, `prisma`, `esbuild`, `fsevents`, `unrs-resolver`.
- `@neon/config` / `@neon/env` are unusual package names. Confirm they are the intended packages and are actually used (`neon.ts`).

## 26. Infrastructure / Deployment Findings

- No `vercel.json`, no `.github/workflows`: no CI to review. The supply-chain surface is local `npm install` plus Vercel's build.
- `next.config.ts` sets no `headers()` (SEC-006), and leaves `poweredByHeader` at its default of true (LOW).
- `images.remotePatterns` allows `*.public.blob.vercel-storage.com`, which is **any** Vercel Blob store, not just this project's (LOW; pin the store hostname).
- Needs production verification: HSTS (Vercel sets it on its domains by default; confirm on the custom domain), production Clerk instance settings, Neon IP allow-list and role privileges, Vercel env scoping (Preview deployments must not use the production DB/Blob token).

## 27. Logging / Audit Findings

- Good coverage. Audited operations: invitations, admin status and assignment, drive create/edit/publish/cancel/extend/permissions, pipeline changes, stage transitions, placements and revocations, drops and undos, imports (row numbers only, no PII), exports, skill reviews, registration links.
- Not audited: **file uploads and document access** (not possible with public Blob URLs), failed authorization attempts, Clerk webhook user deletion.
- **SEC-019 (LOW):** emails are logged in plain text (`app/api/webhooks/clerk/route.ts:147,153,209,243`).
- **SEC-018 (LOW):** audit rows are not DB-immutable.

## 28. Business Logic Findings

| Question | Result |
|---|---|
| Apply after the deadline or after the drive closes? | ❌ refused (`getDriveStatus`, instance status) |
| Apply without eligibility? | ❌ refused, **but eligibility inputs are self-reported (SEC-004)** |
| Apply twice? | ❌ refused (code plus unique index) |
| Withdraw / modify after submission? | ❌ no path, and a trigger |
| Manipulate academic information? | ✅ **yes, freely, before applying (SEC-004)** |
| Apply after being placed? | ❌ refused (standing check) |
| Admin publishes another department's drive? | ❌ keyed on the session department |
| Admin edits another department's drive? | ❌ |
| Admin selects an ineligible student? | ⚠️ allowed. Selection is not re-checked against eligibility; the student was eligible *at apply time* per the snapshot. Acceptable, documented |
| Admin modifies locked recruitment data? | ❌ pipeline versions immutable; changes via proposal |
| Admin accesses another department's applicants? | ❌ |
| Admin creates unauthorized invitations? | ❌ Super Admin only |
| Super Admin violates isolation? | Only by design (global views). The Super Admin cannot drop students or move applications |

## 29. Race Condition Findings

| Operation | Protection | Result |
|---|---|---|
| Apply ×2 | unique `(studentId, driveId)` | safe |
| Select ×2 | unique `StudentPlacement.applicationId` + trigger | safe |
| Select vs reject | none (read-then-write) | last writer wins (SEC-014, LOW) |
| Revoke ×2 | `updateMany where revokedAt null` + trigger | safe |
| Drop ×2 | compare-and-set on batch | safe |
| Accept invitation ×2 (webhook + getOrCreateUser) | `updateMany where status INVITED` | safe |
| Registration link ×2 | `updateMany where userId null` | safe |
| Pipeline version | unique version + partial unique ACTIVE | safe |
| Skill create ×2 | unique `(normalizedName, skillType)` + P2002 handling | safe |
| Publish ×2 | **not verified.** Check that `publishDepartmentDrive` sets status conditionally | manual test |

---

## 30. Security Test Matrix

For every row: positive (authorized succeeds), negative (other role refused), cross-user, cross-dept, direct-request (call the action or route without the UI), modified-id, modified-body, race.

| Feature | Key negative / cross tests to automate |
|---|---|
| Profile links (SEC-001) | save `javascript:alert(1)` as linkedin/github/portfolio/project/credential → **must be rejected** by the schema; admin dialog renders no `javascript:` href |
| Login re-link (SEC-002) | existing SUPER_ADMIN row with email E and clerkId A; new Clerk user B with email E → `getOrCreateUser` must **not** hand B the row |
| Documents (SEC-003) | student A cannot fetch student B's marksheet URL without auth (after moving to private blobs) |
| Eligibility (SEC-004) | after a verification workflow exists: an unverified CGPA edit must not unlock a drive |
| applyToDrive | wrong dept, unpublished instance, closed window, placed, opted out, duplicate, forged `submittedDetails` for read-only keys, concurrent ×2 |
| updateApplicationStage / bulk | other dept's applicationId, stage id from another instance, SELECTED at non-OFFER stage, SELECTED in bulk, move after SELECTED, concurrent SELECT ×2 |
| Placement record/revoke | other dept student, second revoke, revoke by student |
| Drive config/publish/status | other dept's driveId, locked-field override after publish, illegal status transitions, publish while not ready |
| Exports | dept admin passing another `departmentId`, other dept's driveId, oversize |
| Invitations | dept admin calling `inviteDepartmentAdmin`, metadata with an inactive dept, expired invitation, second acceptance |
| Webhook | missing / invalid signature, replayed svix-id, `user.deleted` for a user with applications |
| Uploads | `.html` / `.svg` filename with `image/png` MIME; oversize; student calling the admin logo route |
| Notifications | mark another user's notification read |
| Middleware | session without the role claim reaching `/super-admin-dashboard` must get no data |

Existing suites already cover many of these (`features/*/__tests__/*security*`, `*authorization*`, `application-immutability`, `database-guarantees.integration`). The rows for SEC-001 through SEC-004, the webhook and uploads are the gaps.

---

## 31. Critical Findings

None confirmed from source. **SEC-002 becomes CRITICAL** if production Clerk allows sign-up without email verification, or allows OAuth providers that return unverified emails.

## 32. High Findings

## SEC-001 — Stored XSS through `javascript:` profile links shown to admins

- **Severity:** HIGH. Stored XSS executed in a privileged session. It needs one click, so it is not CRITICAL.
- **Category:** XSS / Input validation
- **Location:** `features/students/schemas/profile.ts:79-93` (validation); `components/admin/students/student-details-dialog.tsx:553,570` (sink)
- **Function:** `updatePersonalInfo` (write), `StudentDetailsDialog` (render)
- **Attack surface:** the student-controlled `linkedinUrl` / `githubUrl` (also `portfolioUrl`, `projectUrl`, `credentialUrl`: accepted, but rendered safely elsewhere)
- **Current behavior:** `z.string().url()` accepts `javascript:` and `data:` URLs. The admin dialog renders them as `<a href>`. React 18.3.1 does not neutralize `javascript:` hrefs.
- **Attack scenario:** a student saves LinkedIn = `javascript:fetch('/…')…`. A Department Admin, or the Super Admin from the institution directory, opens the student and clicks "View Profile ↗". Script runs on the CampusHire origin with the admin's session. It can call any server action the admin can: export rosters, record or revoke placements, and, for a Super Admin, invite a new department admin or change admin status.
- **Impact:** actions performed as an admin, bulk data exfiltration, privilege escalation through Super Admin actions.
- **Root cause:** URL validation checks syntax, not scheme. One component skipped the existing `SafeLink` pattern.
- **Evidence:** `z.string().url().safeParse("javascript:alert(document.domain)").success === true` (verified locally with zod 3.25.76).
- **Recommended fix:** add one shared `httpUrl` schema (`new URL(v)` + protocol ∈ {http:, https:}) and use it for every user-supplied link in `profile.ts`. In the dialog, use `SafeLink` (or a shared `safeHref()`) for LinkedIn/GitHub. Add CSP (SEC-006) as a second layer. Optionally run a one-off query for stored non-`http(s)` values.
- **Required tests:** schema rejects `javascript:`, `data:`, `vbscript:`, and mixed-case or whitespace-prefixed variants. The dialog renders no link for a legacy bad value.
- **Dependencies:** `profile.ts` is shared by student profile forms. `SafeLink` is local to `student-profile-sections.tsx`; move it to `components/shared`.

## SEC-002 — Existing (admin) account re-linked to any new Clerk identity with the same email

- **Severity:** HIGH. Privilege escalation or restoration. Conditional on controlling the email address, so not CRITICAL unless Clerk skips email verification.
- **Category:** Authentication / Privilege escalation
- **Location:** `lib/auth.ts:114-123`; `app/api/webhooks/clerk/route.ts:233-248`; `prisma/schema.prisma` (`AuditLog.user onDelete: Restrict`)
- **Function:** `getOrCreateUser`, `handleUserDeleted`
- **Attack surface:** first sign-in of a Clerk account whose email matches an existing `User` row
- **Current behavior:** when creating the `User` row fails with P2002 on `email`, the code runs `prisma.user.update({ where: { email }, data: { clerkId } })`, which hands the existing row, **including its `role`**, to the new Clerk user. It does not check that the old Clerk user is gone, that the row is a student, or that the email is verified.
- **Attack scenario:**
  1. A Super Admin (or a department admin) is removed by deleting them in Clerk.
  2. The `user.deleted` webhook's `prisma.user.delete` fails, because their `AuditLog` rows are `Restrict`. The error is swallowed with a 200, so the SUPER_ADMIN row survives.
  3. Later, anyone who can sign up with that email (the same person, a successor who inherits a role mailbox such as `tpo@college.edu`, or anyone at all if verification is off) signs in.
  4. `getOrCreateUser` re-links the row. They are Super Admin again. The same applies to a DEPT_ADMIN row whose `DepartmentAdmin.status` is still ACTIVE.
- **Impact:** full Super Admin access. There is no in-app way to disable a Super Admin to stop it.
- **Root cause:** the re-link was added for "Clerk instance swapped" and trusts email equality as identity. Deleting a user fails silently because the FK is Restrict.
- **Evidence:** `lib/auth.ts:114-123`; `route.ts:80-86` returns 200 on any processing error.
- **Recommended fix:** never re-link automatically. For an instance migration, use an explicit one-off script. If a re-link must stay, allow it only when the row is `STUDENT`, the old `clerkId` returns 404 from Clerk, and the Clerk email is `verified`; audit it and notify the Super Admins. Handle `user.deleted` by **deactivating** (a new `User.disabledAt` / status checked in `getCurrentUser`) rather than deleting. Add a Super Admin disable state.
- **Required tests:** a SUPER_ADMIN row plus a new clerkId with the same email → no re-link and no elevated role. `user.deleted` for an admin → the row is marked inactive, and every `require*` refuses it.
- **Dependencies:** `lib/auth.ts`, the webhook, the schema (new status column), `access-state.ts`, `scripts/*` that reference email.

## SEC-003 — Private student documents and rosters on public, permanent Blob URLs

- **Severity:** HIGH. Unauthorized access to sensitive personal data (marksheets, grade cards, experience certificates, roster PII).
- **Category:** Storage / Unauthorized file access
- **Location:** `lib/blob.ts:339-342, 391-394, 510-513, 583-586, 659-662`
- **Function:** `uploadProfilePhoto`, `uploadImportFile`, `uploadStudentDocument`, `uploadCompanyLogo`, `uploadAnnouncementAttachment`
- **Attack surface:** any Blob URL, which is a bearer token with no expiry
- **Current behavior:** every upload uses `access: "public"` with a server-built, **deterministic** path (`student-documents/{studentId}/{kind}-{ms}.{ext}`; no random suffix is requested, and `@vercel/blob` 2.x defaults to none). A replaced document is never deleted. A roster import that is previewed but never committed stays public indefinitely. It holds names, emails, phones, MIS, PRN and roll numbers for a whole department.
- **Attack scenario:** a URL leaks through a shared screenshot, an export, browser history, a forwarded link or a recruiter handoff, and is then readable by anyone forever. With a known student id (visible to admins; cuids are not secret) and the store host (visible in every logo URL), the remaining unknown is a millisecond timestamp. That is hard but not impossible to enumerate if the upload time is roughly known.
- **Impact:** disclosure of academic records and identity documents. Revoking access or deleting an account does not revoke the file.
- **Root cause:** public blobs are used for data that needs authorization.
- **Recommended fix:** store documents and imports as **private** blobs (or keep them public but serve through an authenticated route that checks ownership or department and streams the file, never redirecting to the raw URL). Add `addRandomSuffix: true` at minimum. Delete the previous blob on replace. Sweep `imports/` for objects older than a few hours. Keep only logos and announcement attachments public.
- **Required tests:** student B → 403 on student A's document route; dept admin of another department → 403; the import blob is gone after commit, and orphan files are removed by the sweep.
- **Dependencies:** `lib/blob.ts`, `file-attach-field.tsx`, `student-profile-sections.tsx` (links become route URLs), `commit-import.ts`, and a new download route.

## SEC-004 — Eligibility decided on self-reported, unverified academic data

- **Severity:** HIGH. Bypasses the core business rule (objectives 7 and 8). It is not CRITICAL: every application snapshots the values it was judged on, so the lie is recorded.
- **Category:** Business logic / Eligibility
- **Location:** `features/students/actions/profile-academic.ts:21-140`, `profile-semester-marks.ts:25-120`; evaluator `features/drives/domain/eligibility-evaluator.ts`
- **Function:** `updateAcademicInfo`, `updateSemesterMarks`, `evaluateEligibility`
- **Current behavior:** a student writes their own `currentCGPA`, `activeBacklogs`, `pastBacklogCount`, 10th/12th/diploma percentages and SGPAs, and the evaluator trusts those rows. `SemesterMark.isVerified` exists, but no code ever sets it to true, so nothing is ever verified.
- **Attack scenario:** a student with CGPA 6.2 and 2 backlogs sets CGPA to 8.0 and backlogs to 0, applies to a drive requiring 7.5 / 0, then sets the real values back. The application is accepted, and the snapshot records 8.0 / 0.
- **Impact:** ineligible applicants reach recruiters, and the institution's credibility with companies suffers.
- **Root cause:** the V1 scope has no registrar or verification step for academic data.
- **Recommended fix (a product decision):** (a) make admin-owned fields read-only for students (CGPA and backlogs imported or entered by the department), or (b) add a verification workflow: an edit resets `isVerified`, and eligibility counts only verified values or flags unverified applicants. At minimum, give admins a "values changed since application" indicator by diffing the snapshot against the current record.
- **Required tests:** an unverified CGPA raise does not change eligibility (under (b)); a student cannot write admin-owned fields (under (a)).
- **Dependencies:** profile forms, eligibility evaluator, import template, snapshot views.

## 33. Medium Findings

## SEC-005 — No rate limiting on any endpoint or action

- **Severity:** MEDIUM (per severity rules)
- **Category:** Rate limiting / DoS
- **Location:** global. There is no limiter in `middleware.ts`, the actions or the dependencies.
- **Highest-value targets:**
  1. Uploads (`/api/students/documents`, `/profile-photo`, `/api/admin/*`): unbounded Blob storage cost, 5 MB each.
  2. `/api/admin/students/import`: xlsx parsing is CPU-heavy and has known ReDoS (SEC-009).
  3. `createStudent`: MIS enumeration oracle (SEC-016).
  4. `exportDriveDataset`: large queries.
  5. `searchSkills`: per keystroke.
  6. Notification polling actions.
  7. `saveAnnouncement` / `publishAnnouncement`.
  8. The webhook: signature-checked, so low.
- **What happens now:** unlimited.
- **Recommended fix:** a per-user limiter (Upstash Ratelimit or Vercel KV) keyed on `User.id`, with an IP fallback for unauthenticated routes, applied in the route handlers and in a shared wrapper for mutating actions. Return a typed "slow down" error. Add a per-student storage quota for uploads.
- **Required tests:** N+1 requests within the window are refused, and the limit is per user, not global.

## SEC-006 — Missing security headers (CSP, frame protection, nosniff, referrer policy)

- **Severity:** MEDIUM
- **Category:** Configuration / Clickjacking
- **Location:** `next.config.ts` (no `headers()`), `middleware.ts`
- **Current behavior:** no `Content-Security-Policy`, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. HSTS depends on Vercel defaults (verify).
- **Attack scenario:** an attacker frames admin pages (clickjacking a publish, cancel or placement confirm). With no CSP, SEC-001 has no second layer.
- **Recommended fix:** start with `frame-ancestors 'none'` / `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a restrictive `Permissions-Policy`. Then add a CSP, first in **Report-Only**, allowing Clerk's domains (`*.clerk.accounts.dev` / the custom Clerk frontend API, `img.clerk.com`), the Blob host, and Google Fonts if used. Clerk needs `'unsafe-inline'` styles and specific script sources, so do not enforce a CSP blind.
- **Required tests:** headers present on HTML and API responses; Clerk sign-in still works under the CSP.

## SEC-007 — Upload type trusted from the client; extension from the client filename

- **Severity:** MEDIUM. Content confusion on the Blob origin, a separate origin from the app.
- **Category:** File upload
- **Location:** `lib/blob.ts:293-299, 335, 389, 472-478, 507, 545-551, 580, 623-629, 656`
- **Current behavior:** `file.type` is the browser-supplied MIME, and the stored extension is `file.name.split(".").pop()`. A request with `Content-Type: image/png` and filename `x.html` or `x.svg` is accepted and stored as `….html`/`.svg`. Vercel Blob infers the served content type from the pathname extension.
- **Impact:** attacker-controlled HTML or SVG hosted on the institution's Blob store (phishing, pages that appear trustworthy). It does not reach the app origin's cookies. **Verify** how Vercel Blob serves `text/html` from public stores (content-disposition behavior).
- **Recommended fix:** derive the extension from the validated type (`image/png → png`), sniff magic bytes (`%PDF-`, PNG/JPEG/WebP signatures), and pass an explicit `contentType` to `put`.
- **Required tests:** an `.html` name with a PNG MIME is stored as `.png` or refused; a non-PDF body labeled `application/pdf` is refused.

## SEC-008 — Internal error messages returned to clients

- **Severity:** MEDIUM (information disclosure)
- **Category:** Error handling
- **Location:** `features/students/utils/action-error.ts:9-13`; catch blocks in `profile-photo.ts:42-47`, `profile-certifications.ts`, `profile-experience.ts`, `profile-projects.ts`, `profile-skills.ts`, `profile-preferences.ts` (all return `error.message` for any `Error`)
- **Current behavior:** Prisma errors (`Invalid prisma.x.update() invocation … Unique constraint failed on (email)`, sometimes with model and field names and file paths) reach the browser.
- **Recommended fix:** return `error.message` only for known domain errors (`AuthorizationError`, zod, an explicit `UserFacingError`), and a generic message otherwise. Keep `console.error` server-side.
- **Required tests:** a forced Prisma failure produces the generic message only.

## SEC-009 — Vulnerable `xlsx` 0.18.5 parsing uploaded files on the server

- **Severity:** MEDIUM. HIGH advisories, but the upload is limited to authenticated department admins.
- **Category:** Dependency
- **Location:** `features/excel-import/parser/parse-import-file.ts:62`; `package.json` (`xlsx ^0.18.5`)
- **Impact:** prototype pollution or ReDoS from a crafted workbook. A malicious file forwarded to an admin, or a compromised admin account, can hang or corrupt the serverless function.
- **Recommended fix:** use `xlsx` ≥ 0.20.2 from `https://cdn.sheetjs.com` (the npm registry copy is frozen), or `exceljs`, or accept CSV only. Keep the 5 MB cap and add a parse timeout or row cap.

## SEC-010 — Clerk `user.deleted` hard-deletes and cascades; webhook failures are silent

- **Severity:** MEDIUM (data integrity, destructive)
- **Category:** Webhook / Database
- **Location:** `app/api/webhooks/clerk/route.ts:80-86, 233-248`; schema cascades (`Student.user`, `DriveApplication.student`, snapshot, stage events, `StudentPlacement.student`: all Cascade)
- **Current behavior:** a user deleted in Clerk, possibly by the user themselves if `<UserProfile/>` allows account deletion, triggers `prisma.user.delete`. For a user without audit rows it cascades through the student record and **their applications, snapshots and placements**. For users with audit rows it fails. Either way it returns 200, so Clerk does not retry.
- **Recommended fix:** soft-deactivate instead of deleting (see SEC-002). Change `Student.user` to `SetNull` or `Restrict`. Return a non-2xx status on unexpected failures so Svix retries, with idempotency on `svix-id`. Verify the webhook against the raw body (`req.text()`).
- **Required tests:** `user.deleted` for a student with applications keeps every application and snapshot.

## 34. Low Findings

| ID | Title | Location | Why LOW | Fix |
|---|---|---|---|---|
| SEC-011 | Middleware fails open without the role claim; layouts don't check role | `middleware.ts:45-49`; `app/(student)/layout.tsx`, `app/(super-admin)/layout.tsx` | every page and action re-checks from the DB (verified) | a role check in each group layout via `requireRole`, redirecting to the right dashboard |
| SEC-012 | Missing string length limits | `features/students/schemas/profile.ts`, `registration.ts` | server actions cap the body at 1 MB | `.max()` on every free-text field |
| SEC-013 | Global skill moderation lets Dept A remove a skill from Dept B students | `features/skills/actions/review-skill.ts:79-130` | documented design; pending skills only | restrict reject to skills requested by own-dept students, or move review to the Super Admin |
| SEC-014 | Stage move is read-then-write (last writer wins) | `features/applications/domain/move-application.ts:183-193` | the SELECTED race is blocked by a unique index and a trigger | `updateMany where { id, status: current, currentStageId: current }`; fail on count 0 |
| SEC-015 | `photoUrl` / `companyLogoUrl` accept any host | `profile.ts:355`, `drive-core.ts:52` | at most an admin IP/referrer leak via `<img>` | require this project's Blob host |
| SEC-016 | Registration responses reveal whether an MIS exists or is linked | `features/students/utils/registration-match.ts` | still needs the verified email to link | same generic message for "no record" and "mismatch"; rate limit |
| SEC-017 | `fanOutDeadlineReminder` exported from a `"use server"` module without auth | `send-deadline-reminder.ts:40` | not imported by any client module, and Next 15 does not expose unused action ids | move it to `domain/` (not a `"use server"` file) |
| SEC-018 | AuditLog is not DB-immutable | schema / migrations | there is no app path to edit or delete it | a `BEFORE UPDATE OR DELETE` trigger like the other history tables |
| SEC-019 | Emails logged in plain text | `app/api/webhooks/clerk/route.ts:147,153,209,243` | server logs only | log ids, not emails |
| SEC-020 | Production DB dump on the workstation | `backups/*.dump` (gitignored) | local only | encrypt or delete; keep backups off laptops |
| SEC-021 | Build-time advisories (prisma → deepmerge-ts, next → postcss) | `package-lock.json` | not on the request path | upgrade on the next patch releases |
| SEC-022 | `images.remotePatterns` trusts every Vercel Blob store; `poweredByHeader` on | `next.config.ts` | hardening | pin the store host; `poweredByHeader: false` |
| SEC-023 | Webhook verifies re-serialized JSON, not the raw body; no svix-id dedupe | `route.ts:39-40` | reliability; replay window is ±5 min and handlers are mostly idempotent | `await req.text()`; store processed ids |

## 35. Recommended Fix Order

1. **SEC-001** (small, isolated): a shared `httpUrl` schema plus `SafeLink` in the dialog. Same PR: scan for stored non-`http(s)` URLs.
2. **SEC-002 + SEC-010** (one module): remove the auto re-link, soft-deactivate on `user.deleted`, add a Super Admin disable state, and make `Student.user` non-cascading.
3. **SEC-006**: static headers first (frame, nosniff, referrer, permissions), then CSP in Report-Only.
4. **SEC-003 + SEC-007**: private or authenticated document delivery, content-type from sniffed bytes, delete on replace, sweep imports.
5. **SEC-005**: a rate-limit wrapper; uploads, import, registration and export first.
6. **SEC-008, SEC-009**: generic errors; replace xlsx.
7. **SEC-004**: needs a product decision (admin-owned academics vs a verification workflow). Raise it with the placement office now, because it changes the import template and profile UX.
8. The LOW table as hardening.

## 36. Files That Need Modification

- `features/students/schemas/profile.ts`, `components/admin/students/student-details-dialog.tsx`, `components/admin/students/student-profile-sections.tsx` (move `SafeLink` to `components/shared/`)
- `lib/auth.ts`, `app/api/webhooks/clerk/route.ts`, `prisma/schema.prisma` + new migration (user status, `Student.user` onDelete, AuditLog trigger), `features/admin-accounts/domain/access-state.ts`
- `next.config.ts` (headers, remotePatterns, poweredByHeader) and/or `middleware.ts` (CSP nonce if adopted)
- `lib/blob.ts`, a new `app/api/files/[...]/route.ts` (authenticated delivery), `components/ui/file-attach-field.tsx`, `app/api/students/*`, `app/api/admin/*`, `features/excel-import/actions/commit-import.ts`
- a new `lib/rate-limit.ts` plus call sites
- `features/students/utils/action-error.ts` and the profile action catch blocks
- `features/excel-import/parser/parse-import-file.ts`, `package.json`
- `features/students/actions/profile-academic.ts`, `profile-semester-marks.ts`, the eligibility evaluator (SEC-004, after the decision)
- LOW items: `review-skill.ts`, `move-application.ts`, `send-deadline-reminder.ts` → `domain/`, `registration-match.ts`, route-group layouts

## 37. Tests That Need To Be Added

- `features/students/__tests__/profile-url-safety.test.ts`: scheme allowlist for every link field.
- `lib/__tests__/auth-relink.test.ts`: no role inheritance on an email collision; a deactivated user is refused.
- `app/api/webhooks/clerk/__tests__`: `user.deleted` preserves applications; raw-body verification; retry on failure.
- `app/api/files/__tests__`: document delivery ownership and department matrix.
- `lib/__tests__/blob-type.test.ts`: magic-byte and extension derivation.
- `lib/__tests__/rate-limit.test.ts` plus one integration test per protected route.
- `features/students/__tests__/action-error.test.ts`: no Prisma text leaks.
- `tests/integration/audit-log-immutable.integration.test.ts`.
- `features/applications/__tests__/move-application-race.test.ts`: compare-and-set.
- Header snapshot test (`next.config` headers present).

## 38. Final Production Security Checklist

**Verified in code (this audit)**
- [x] Server-side auth on every action and route handler
- [x] Roles from the DB, never from client or metadata
- [x] Department scope from the session on every dept-admin path
- [x] No IDOR in reviewed id-based reads and writes
- [x] No raw-SQL injection
- [x] No `dangerouslySetInnerHTML`
- [x] CSV formula injection defused
- [x] Application, snapshot, placement and pipeline immutability enforced in the DB
- [x] Invitations cannot grant SUPER_ADMIN
- [x] No secrets in git or history

**Must fix before production**
- [ ] SEC-001, SEC-002, SEC-003
- [ ] SEC-004 decision recorded (fix, or accept the risk in writing)
- [ ] SEC-006 headers
- [ ] SEC-005 rate limits on uploads, import, registration and exports

**Requires production configuration verification (cannot be checked from source)**
- [ ] Clerk: email verification required at sign-up; no OAuth provider with unverified email; session token includes `publicMetadata`; session lifetime and inactivity timeout; allowed redirect origins; `<UserProfile/>` account self-deletion disabled
- [ ] Clerk webhook endpoint configured with the production signing secret; events limited to user.created/updated/deleted
- [ ] Vercel: env vars scoped per environment (Preview ≠ production DB/Blob); HSTS on the custom domain; Deployment Protection on previews
- [ ] Neon: least-privilege app role (no DDL at runtime); IP allow-list; PITR/backups
- [ ] Vercel Blob: confirm deterministic URLs and how `.html` is served
- [ ] `CLERK_WEBHOOK_SECRET` and `BLOB_READ_WRITE_TOKEN` required in production (`lib/env.ts`)

**Requires authenticated multi-role testing**
- [ ] The §30 matrix with a student, two department admins in different departments, and the Super Admin, replaying captured server-action requests with swapped ids
- [ ] Drive status transitions called directly with illegal targets
- [ ] Concurrent publish, and a concurrent stage move by two admins

**Requires external tooling**
- [ ] DAST (OWASP ZAP / Burp) against a staging deployment, including header and CSP checks
- [ ] Dependency monitoring (Dependabot / `npm audit` in CI)
- [ ] Secret scanning in CI (gitleaks / GitHub secret scanning)

**Not verified in this pass (explicitly)**
- Every `features/**/queries/*` file line by line. Representative and all id-taking queries were read, and the rest were checked for an auth call only.
- Client components beyond link sinks and storage usage.
- Runtime behavior of Clerk, Vercel Blob and Next.js protections, which are stated from documentation, not observed.
