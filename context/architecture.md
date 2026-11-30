# Architecture Context

## Stack

| Layer          | Technology                          | Role                                                         |
| -------------- | ------------------------------------ | -------------------------------------------------------------- |
| Framework      | Next.js 14+ (App Router) + TypeScript | Full-stack app: pages, layouts, server actions, API routes    |
| UI             | Tailwind CSS + shadcn/ui             | Styling and component primitives, themed via ui-context.md     |
| Auth           | Clerk                                | Sign-up/sign-in, email verification (OTP), session, role storage in user metadata |
| Database       | PostgreSQL via Neon + Prisma         | System of record for all structured data                       |
| File Storage   | Vercel Blob                          | Profile photos and job description PDFs                        |
| Deployment     | Vercel                               | Hosting for the Next.js app, connected to Neon and Vercel Blob |
| Testing        | Vitest                               | Unit tests for core logic (eligibility matching, validation)    |

## System Boundaries

- `app/` — Route segments only (pages, layouts, route handlers). No business logic lives here — routes call into `features/`.
- `middleware.ts` (root) — session/route protection only: Clerk normally, the demo-mode handler when `DEMO_MODE` is on (see "Demo mode" below). Redirects unauthenticated requests and blocks a role from entering another role's route group. Does not perform department-scope or resource-level checks — those live in the server action/route handler itself.
- `features/` — One folder per domain: `auth/`, `students/`, `drives/`, `departments/`, `admin-accounts/`, `excel-upload/`. Each feature folder owns its own server actions, data access, validation schemas, and feature-specific components.
- `components/ui/` — shadcn/ui generated components only. Not hand-edited beyond shadcn's own CLI updates.
- `components/shared/` — Cross-feature UI (sidebar, topbar, app shell, badges, cards) used by more than one feature.
- `features/resumes/` — the profile resume (roadmap 1.2): a pure formatter and the A4 template. `features/roadmap/` — the roadmap Part 2/3 **previews** (sample data, see below). `features/demo/` — demo-mode sign-in, the demo tour and its data.
- `lib/` — Cross-cutting utilities: Prisma client singleton, `session.ts` (who is signed in) and `demo-mode.ts`, Clerk helpers, role/permission checks, Vercel Blob helpers, drive-status computation (deadline → open/closed).
- `prisma/` — `schema.prisma` and migrations. The only place the database schema is defined.
- `scripts/demo/` — demo mode only: `demo-db.mjs` (a private local Postgres cluster in `.demo-db/`), `seed-demo.ts` (fictional data; refuses any other database) and `run-demo.mjs` (`npm run demo`).
- `scripts/` — One-off operational scripts, not part of the app runtime. Currently just `seed-super-admin.ts` — creates the first Super Admin in Clerk and mirrors it into Postgres. Run manually, once, per environment.
- `context/` — This six-file system. Read before any implementation work.

## Storage Model

- **Database (Postgres via Prisma)**: all structured data — users, roles, departments, student profiles (personal/academic/skills/projects/experience/certifications/preferences), drives, eligibility rules, drive applications, admin accounts, audit log entries. This is the single source of truth for anything queried, filtered, or joined.
- A drive has no stored `status` column. Whether it is taking applications is computed at read time from its **application window**: open ⇔ `applicationStartDate` ≤ now ≤ `applicationDeadline` (the Application End Date), both inclusive; before the start it is "upcoming", after the end "closed". Every screen, action and query decides through `getDriveStatus()` in `features/drives/utils/drive-status.ts` — `openApplicationWhere()` and `openApplicationSql()` state the same rule for Prisma and raw SQL — so the rule can never drift between screens. The **Next Stage Date** (`nextStageDate`, formerly "Drive Date": the date of the round after applications) never decides whether applications are open.
- **Drive dates are India days.** Forms submit calendar days; `features/drives/domain/drive-window.ts` turns them into instants (start at 00:00 IST, end at 23:59:59.999 IST, next stage at 00:00 IST) and holds the rules every form and every action share (`validateDriveDates`): start ≥ today (same day valid; applied to a new drive and to an edit that moves the start), end > start, next stage > end — judged on India calendar days. The same order is a CHECK on the master row; a department's resolved dates are checked in code (`checkStoredWindow`).
- A `DriveApplication` has a unique constraint on `(studentId, driveId)` at the database level — this is what makes "apply once" a guarantee rather than a convention. The row's *content* is never edited by the student; its `stage` and `status` are owned by the department admin running the drive and advanced through the single server action `updateApplicationStage`. A student has **no write path at all after submission**: `applyToDrive` only ever inserts, and there is no action that edits or deletes an application. Withdrawal was removed — it used to delete the row, which contradicted the "applications are final" rule in `project-overview.md` and let a student silently vacate a drive's applicant count. `ApplicationStatus.WITHDRAWN` is retained on the Prisma enum so historical rows still read, but nothing writes it: it is absent from `updateApplicationStageSchema` and refused by `validateStageTransition`.
- **Placement is derived, never stored.** A student counts as placed when they hold a `DriveApplication` with `status = SELECTED`. There is no placement column on `Student` — the former `placementStatus` text column was written by nothing and read with three different casings, so every "Placed" count built on it was structurally always zero. Every screen resolves placement through `features/students/utils/placement-status.ts` (`PLACED_STUDENT_FILTER` for queries, `resolvePlacementState` for a row), so the definition cannot drift between the dept-admin and super-admin panels again.
- `Student.optedIn` records whether a student is participating in campus placement at all; `Student.optedInLocked` lets a department admin freeze that choice so the student can no longer change it. Both the student (settings) and the department admin (student roster) can write `optedIn`; only the admin can write the lock, and the server re-reads the lock before accepting a student's change.
- A student's pre-college record branches on `Student.entryType`, captured on the registration card. It lives on `Student` rather than `StudentAcademic` because it is known before any academic record exists — that table's CGPA and semester columns are `NOT NULL`, so capturing it there would need a placeholder row, and a 0.0 CGPA reads as a real value to every eligibility comparison. A `REGULAR` student submits a 12th record and studies semesters 1–8; a `DIPLOMA` (lateral-entry) student submits a diploma instead, is admitted into the second year, and has no semester 1 or 2 marks. The branch that does not apply is stored as `NULL`, never zero-filled — a 0% score would read as a real value and silently fail every eligibility comparison. `features/students/utils/entry-type.ts` owns the semester range and the "which percentage counts" resolution.
- **File Storage (Vercel Blob, SEC-003/SEC-007)**: company logos are public assets. Student photos and documents, announcement attachments, and temporary roster imports use a separate private Blob store. Postgres stores a random object key and metadata in `StoredFile`; profile and announcement rows hold `/api/files/<id>` references, which are never credentials. The authenticated file route checks current ownership, department or announcement audience and audits sensitive reads. Roster bytes are server-only, expire for use after one hour, and are deleted on commit/cancel or by the daily cleanup. See `docs/security/security-phase-4-private-files.md` for the flow map and rollout status.
- The database stores a URL/reference to any blob it needs to reference (profile photo, JD PDF) — never the file itself.
- **Student identity.** `Student.id` (cuid) stays the primary key — every foreign key points at it. The institutional identifier is `misNumber` (unique), with `prnNumber` (unique, optional), `rollNumber` (unique) and `email` (unique). All four are stored normalised by `features/students/utils/student-identity.ts` (upper case, no whitespace; email lower case), and the MIS/PRN shape is also a CHECK. MIS, roll number and batch are required at every write boundary (import, manual add, verification, approval); the columns stay nullable only for students created before Phase 1.
- **Batch is the expected passout year.** `Student.expectedPassoutYear` (e.g. 2027) is the stored batch; the label ("2023-27") is derived by `batchLabel` in `features/students/utils/batch.ts` and nowhere else, and a typed batch is read by `parseBatch` there. It replaced `Student.batchYear`, whose meaning was never defined and which was dropped, not copied. Every batch filter, BATCH_YEAR drive rule and announcement batch target is a list of passout years.
- **Clerk**: authentication credentials and session state. The app's `User` table stores a `clerkId` foreign key and the app-specific role — it does not duplicate credentials.

## Auth and Access Model

- Every user authenticates via Clerk. Department admin accounts are created by the super admin through an internal "add admin" flow and never through public sign-up.
- **Who is signed in is asked in one place:** `getSessionIdentityId()` in `lib/session.ts` (wrapped by `getAuthUserId()` in `lib/auth.ts`). It returns Clerk's user id normally, or the demo account id in demo mode; both are stored in `User.clerkId`, so every lookup after it is identical. Nothing else calls Clerk's `auth()` for identity: layouts, pages and `resolveCurrentAccount` go through it. Client components read the user and sign out through `components/auth/app-session.tsx` (`useAppUser`, `useAppSessionActions`, `AppSignOutButton`), never Clerk's hooks directly.
- Students reach the platform two ways, and both converge on the same `Student` record:
  1. **Bulk import.** A department admin imports their roster. Those rows sit in `Student` with `isPending = true` and `userId = null` — known to the college, no account yet.
  2. **Self sign-up.** Anyone can sign up through Clerk, but signing up does not grant student access. The student fills the verification card — MIS, name, phone, roll number, department and batch required, PRN optional; the email is the Clerk-verified one and is never typed. The MIS number finds the roster record; name, roll number, department and batch must all agree with it; and the record's email must be the account's verified email. Then the account is linked (`isPending → false`) and admitted immediately. No record for that MIS or email creates a `StudentAccessRequest` and a "waiting for confirmation" screen.
- The rules live in one pure function, `decideRegistrationOutcome` (`features/students/utils/registration-match.ts`). A partial match — right MIS, wrong roll number — is refused with one message that never names the wrong field, so nobody can probe a stranger's record field by field. When every detail matches but the roster lists a different email, only a department admin can vouch: the request carries the MIS number, and approving it links the account to that roster record (taking the verified email) instead of creating a second one. A roster row already linked to another account is refused outright rather than re-linked.
- The Super Admin role has no sign-up path at all — the first (and only, for V1) Super Admin is created once per environment by running `scripts/seed-super-admin.ts`, which creates the user in Clerk via its backend API and mirrors the record into Postgres with `role = SUPER_ADMIN`. This script is run manually by whoever sets up the environment (local, staging, production) — it is not exposed as an app route, and running it twice must be a safe no-op (upsert on a fixed, env-configured email).
- Role (`STUDENT`, `DEPT_ADMIN`, `SUPER_ADMIN`) is stored in Clerk's user metadata and mirrored on the app's `User` record at creation time. Role is read from the authenticated session server-side — it is never trusted from client input.
- **After sign-in everyone lands on `/`** (Clerk's sign-in/sign-up fallback redirect; the landing page's own login links carry no `redirect_url`). Its "Go to dashboard" is decided by `dashboardDestination` (`features/dashboard/domain/dashboard-destination.ts`) from `resolveCurrentAccount()` — the role stored on the bound `User`, not Clerk metadata: student → `/student-dashboard`, department admin → `/admin-dashboard`, super admin → `/super-admin-dashboard`; a deactivated, identity-conflicted or unverified identity → `/account-unavailable`. Middleware's own bounce of a protected URL still carries `redirect_url` back to that URL.
- **The public landing page (`/`)** is `app/page.tsx` (server: session → `isAuthenticated`, `dashboardHref`) rendering the client `components/landing/landing-page.tsx`; all of it is presentation — no data is read beyond the session, and every figure on it is fixed content from `components/landing/landing-content.ts`. One scroll listener (`use-landing-motion.ts`) drives the pinned scenes; `use-sequence-hold.ts` briefly holds scrolling during three one-shot animations. The intro video is opt-in (`showIntro` is `false`). Full reference: `docs/design/landing-page.md`.
- **Offer-rejection bans (2026-10-01):** a department admin can record that a placed student of their own department rejected an offer; the placement is withdrawn (`revocationKind = STUDENT_OFFER_REJECTION`) and the student may not apply to their next N eligible opportunities, N copied from the Super Admin's policy (`InstitutionSettings.defaultOfferRejectionBanCount`). Qualification is unchanged; admission is a separate gate backed by an append-only opportunity ledger, enforced inside `applyToDrive` under a shared student row lock that every placement write also takes. Full reference: `docs/guides/offer-rejection-bans.md`.
- **Clerk redirect env vars:** only `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` / `..._SIGN_UP_FALLBACK_REDIRECT_URL` (both `/`) are used; the deprecated `..._AFTER_SIGN_IN_URL` / `..._AFTER_SIGN_UP_URL` were removed (2026-09-30).
- A `Student` record belongs to exactly one `Department`. A `DEPT_ADMIN` account is scoped to exactly one `Department` via an `adminOf` relation — but a `Department` can have many `DEPT_ADMIN`s pointing at it (one-to-many from Department, many-to-one from each admin). All admins on the same department have identical permissions; the relation carries no primary/backup distinction.
- Access control is enforced in three layers: (1) Next.js middleware blocks unauthenticated access to any `(student)`, `(admin)`, or `(super-admin)` route group; (2) each server action/route handler re-checks the caller's role and department scope before reading or writing; (3) all list/read queries for a `DEPT_ADMIN` are automatically scoped with a `departmentId` filter — there is no code path that returns cross-department data to a department admin.
- Drive eligibility is computed and filtered server-side. The API/server action that lists drives for a student runs the eligibility comparison (CGPA, backlogs, department) against that student's own record before returning results — the client never receives ineligible drives to hide.

## Read Path and Query Cost

Every hosted Postgres query is a network round trip, and a page that issues
twenty of them is slow no matter how well indexed it is. Two rules keep the
read path cheap, and both are load-bearing rather than stylistic:

- **Auth helpers are request-memoised.** Every DB-reading helper in
  `lib/auth.ts` is wrapped in React's `cache()`. Pages, layouts and the query
  functions they call all re-invoke these helpers — that is the intended
  design, and it is only affordable because the first call per request is the
  only one that reaches Postgres. A new helper that reads the database on an
  authorization path belongs in that file, wrapped the same way. Do not
  "optimise" by threading the user object through every signature.
- **`relationJoins` is enabled in `schema.prisma`, and that is what matters.**
  Without it Prisma emits one query per `include`d relation, so a
  nine-relation read is ten round trips. With it, `join` becomes the *default*
  for every relation read in the app — measured on this database, the student
  profile goes from 10 queries / ~3,400ms to 1 query / ~300ms. New code does
  not need to opt in; a few call sites pass `relationLoadStrategy: "join"`
  explicitly, which is documentation rather than a behaviour change. What you
  must not do is pass `relationLoadStrategy: "query"`, which opts back out.
- **Independent queries go out together.** A `count` and its `findMany` for
  the same screen do not depend on each other and belong in one
  `Promise.all`. The same goes for unrelated sections of a page.
- **Filter in SQL, not in JavaScript.** Drive eligibility by department is a
  real FK membership check — `eligibleDepartmentLinks: { some: { departmentId } } }`
  against the `DriveEligibleDepartment` join table — not a prefilter. (This
  used to be a JSON array stored as text, `Drive.eligibleDepartments`, which
  could only support a *narrowing* `contains` substring prefilter rechecked
  exactly in JS afterwards; that column was dropped once every read and write
  path moved to the join table.) The general rule still applies to any other
  filter that cannot be expressed exactly at the database: push a narrowing
  prefilter down and keep the exact check in JS. A prefilter may over-match;
  it must never under-match, or it silently hides rows a user is entitled to.

## The drive domain model

```
MASTER DRIVE          →  `Drive`
  ↓                      one row per opportunity, owned by whoever posted it
DEPARTMENT INSTANCE   →  `DriveDepartmentConfig`   unique (driveId, departmentId)
  ↓                      what a department owns and configures
APPLICATION           →  `DriveApplication`
```

`DriveEligibleDepartment` is the **assignment** edge — which departments a
master drive is open to. An instance row need not exist for an assigned
department; a missing instance means "inherit everything from the master",
which is the state every assigned department is in until its admin saves a
configuration. (Measured on production: 97 assignment rows, 0 instance rows.)

**No table was renamed to express this.** The schema already supported the
model; `features/drives/domain/` is the vocabulary laid over it, so reading the
code does not require remembering that "config" means "instance".

- **The discriminant is `DriveKind`** (`CENTRAL` | `DEPARTMENT`), derived from
  the existing `Drive.isCentralDrive` column via `driveKindOf()`. Branch on it
  rather than inferring intent from a null `departmentId` — that inference is
  what made `getDriveDetail` reject every central drive for a department admin.
  `driveKindColumns()` is the only place those two columns are set, so a
  central drive can never be given an owning department.
- **Origin is `isCentralDrive`** (Item 16): true for a drive the Super Admin
  posted, false for one a department posted for itself. Set once, server-side,
  from the session's role by `postDrive` — a department admin always gets a
  department drive in their own department with themselves as
  `createdByUserId`, the Super Admin always a central one — and never by an
  edit. The drive form's schema refuses the origin columns outright. A CHECK ties
  it to `departmentId` (central ⇔ no owning department). Every central view
  filters on it (`getCentralDrives`, `getRecentCentralDrives` for the Super
  Admin dashboard); every department view on the department and
  `isCentralDrive: false`.
- **`resolveDepartmentDrive(master, instance)`** is the single abstraction for
  department-facing drives. It returns a flat object: the master row with the
  instance's values overlaid field by field (`??`, so an instance's deliberate
  empty string is kept rather than inherited), plus the three instance-only
  fields `seatingAllocation`, `specialInstructions`, `coordinatorEmail`, and
  the pre-placement talk's `pptMode`, `pptVenue`, `pptAt`. **That
  resolved shape is a contract** — six components read it directly, so fields
  may be added but not removed or renamed. (One deliberate exception, Phase 3:
  `driveDate` became `nextStageDate` everywhere at once, with every reader
  updated and type-checked, per the tracker's Item 11.)
- **One drive form (Item 10, Phase 4).** Super Admin Post Drive
  (`/super-admin-dashboard/drives/new`) and a department admin's Post / Edit
  Drive are one component, `components/drive-form/drive-form.tsx`, with one
  schema (`schemas/drive-form.ts`, `.strict()`), one set of role rules
  (`domain/drive-form-rules.ts` → `checkDriveFormForRole`) and one pair of
  server actions (`actions/drive-form-actions.ts` → `postDrive`, `saveDrive`).
  The form runs the schema and role rules live (`checkDriveForm`); the actions
  run them again and decide the kind from the session. Only the role's fields
  differ: the Super Admin picks All departments (the default,
  `departmentScope` omitted or `ALL`, resolved to every active department when
  written) or specific ones, sets recruitment stages and department edit
  permissions, and batches are optional; a department admin's drive is locked
  to their own department, carries selection rounds, logistics and the
  application form, and needs a batch. A Super Admin's drive for one
  department is still central. Central Drive Processing (a department
  configuring its instance, `DepartmentDriveConfigPanel`) keeps its
  inherit/override model and shares the date helpers, batch picker and rules
  engine — and the **Drive Day Logistics** card (Item 13,
  `features/drives/components/drive-logistics-card.tsx`), the one logistics
  card both entry points render. Eight fields, all optional everywhere (no
  publish gate): venue, reporting time, seating, coordinator name / phone /
  email, PPT link, instructions. A department's own drive stores them on
  `Drive` (`contactPerson`/`contactPhone` are its coordinator columns); a
  central drive's department stores them on its instance, and
  `resolveDepartmentDrive` prefers the instance, then the drive.
  **Reporting time** is picked on a clock and stored as "HH:MM"
  (`domain/reporting-time.ts`; older free text is displayed as written and
  must be re-picked to save). **"Before the drive"** asks whether there is a
  pre-placement talk, then online (`pptLink` + `pptAt`) or offline
  (`pptVenue` + `pptAt`), stored with `pptMode`
  (`PreDriveSessionMode`: NONE / ONLINE / OFFLINE; NULL = not answered, and
  an unanswered drive's link reads as online). `preDriveSessionColumns`
  (`domain/pre-drive-session.ts`) is the one writer of the four columns and
  clears what the mode does not use; an instance that has answered replaces
  the master's talk as a group in `resolveDepartmentDrive`, so "no talk" or
  "offline" never inherits the master's link.
  `schemas/drive-core.ts` holds the field constraints these compose.
- **Writes are shared too.** `domain/drive-write-data.ts` builds the column
  payload once per kind, and `domain/persist-drive.ts` owns the
  drive-plus-eligibility transaction and the audit entry. An edit never
  rewrites `isCentralDrive` or `departmentId`, so a drive cannot change kind or
  owner after creation.
- **Authorization boundaries are unchanged by the unification**: `SUPER_ADMIN`
  owns master/central drives, `DEPT_ADMIN` owns their own department's drive
  and their own instance of a central one, and a department drive reaches only
  the department that posted it.

## The Master Drive → Department Drive workflow

```
SUPER ADMIN   Master details → Admin edit permissions → Recruitment stages
              → Review → Department assignment        (post-central-drive-modal)
DEPT ADMIN    Drive details → Student auto-fill fields → Eligibility criteria
              → Eligible batches → Recruitment stage review → Student preview
              → Publish                                (department-drive-config-panel)
STUDENT       Published + eligible department drive → details → application
              → snapshot → recruitment pipeline
```

- **The master is the company-level truth.** Company, logo, package, role, JD,
  dates, the master recruitment pipeline (`Drive.masterPipeline`, a validated
  JSON template — see `features/recruitment/domain/master-pipeline.ts`) and
  which details departments may edit. The Super Admin does **not** configure
  student application fields; each department does, in the existing
  `DriveApplicationField` system.
- **Admin edit permissions are data, enforced on the server.**
  `Drive.departmentEditableFields` lists the content fields a department may
  override (`DEPARTMENT_EDITABLE_FIELDS`: role, JD, requirements, skills, next stage
  date, deadline); anything else is LOCKED to the master's value.
  `saveDriveDepartmentConfig` refuses an override of a locked field
  (`findLockedOverrideAttempts`) whatever the form sent; clearing an override
  back to the master is always allowed. Only the Super Admin changes the list
  (`setDepartmentEditPermissions`, audited); locking a field clears existing
  overrides of it on unpublished department drives only. A CHECK keeps the
  column to known keys. Existing central drives were migrated with all six
  open — what departments could already do.
- **Only selected departments get the drive.** Creation assigns exactly the
  departments picked in the last step (none are preselected); a department
  admin's list is its assignments only.
- **Recruitment stages start from the master.** A department drive's first
  pipeline version is copied from the master's stages
  (`initialDepartmentPipeline`) when it first needs one — a proposal, or
  publishing. For a Super Admin drive the department admin only *reviews*
  stages and proposes changes, before and after publishing; the Super Admin
  approves (unit-3's request flow). A department's own drive is still edited
  directly until published. When the Super Admin changes the master pipeline,
  unpublished department drives still running the previous master stages
  unchanged follow; the others keep their own.
- **Draft, save, continue.** Every step saves as a draft (venue and reporting
  time are no longer required to save). `departmentDriveReadiness` computes,
  from the stored, resolved configuration, which steps are complete — the
  wizard opens at the first incomplete one — and whether it may be published.
- **Publish validation is that same function, on the server.**
  `publishDepartmentDrive` refuses unless `readiness.ready`: role and JD, valid
  dates, deadline in the future and before the next stage date, venue and reporting
  time, a valid form with at least one field, a valid rule set, batch
  targeting, a valid pipeline, the assignment, the lifecycle state, and a
  master that is not cancelled or archived. Every issue is listed at once.
- **The preview is the student's view.** `buildStudentDriveView`
  (`domain/student-drive-view.ts`) builds what a department's students
  receive; `getDriveDetail` (the student page) and
  `getDepartmentDrivePreview` (the admin's final step) both call it, from the
  same rows loaded with the same include. There is no preview model.

## The department admin's drive dashboard and configuration workspace

Three screens, one per job:

- **`/admin-dashboard/drives` — the dashboard.** KPI aggregates and one page
  of drive summaries for both kinds, read from this department's
  `DriveDepartmentConfig` rows (every drive a department runs has one).
  Filtering, search, tabs, sorting and paging (20) happen in SQL
  (`queries/get-department-drive-dashboard.ts`); the department scope is the
  first clause, from the session. Applicants are counted, never loaded. The
  only configuration read is `getDepartmentDriveReadiness` for the unpublished
  Super Admin drives on the page shown, in one batch, for "4/7 steps". The
  names a drive is given (Needs Setup, Draft, Ready to Publish, Published,
  Applications Closed, Archived, Cancelled), its tab and its actions come from
  `domain/drive-dashboard-status.ts` — nothing new is stored.
- **Drive status on a published drive follows recruitment**
  (`driveDashboardStatus` with `RecruitmentProgress` from
  `queries/recruitment-progress.ts` — batched counts for the page's drives,
  this department's students only, never stored): **Published** while
  applications are open and nobody has moved on; **Applications Closed** once
  the deadline passed; the **round's stage name** (e.g. "Aptitude") once an
  in-progress applicant is past the first stage — the furthest such stage;
  **Completed · N selected** once anyone is selected or reaches the Offer
  stage, once applications are over with applicants and nobody left in
  progress, or when the admin closes the drive (lifecycle CLOSED, now labelled
  *Close drive (mark completed)*). The dashboard row and every drive header
  (view, configure, edit) use the same function and pill. The status tabs
  still filter by lifecycle and deadline in SQL.
- **`/admin-dashboard/drives/[id]/configure` — the configuration workspace**
  for a Super Admin drive: the seven steps of `DepartmentDriveConfigPanel`
  with a sticky stepper and save bar, loaded for that one drive only
  (`getDepartmentCentralDrive`). A department's own drive is redirected to its
  drive form (`/edit`), because it is live from the moment it is posted.
- **`/admin-dashboard/drives/[id]` — the drive workspace** (below), which also
  holds the lifecycle panel (close, archive, cancel).

## The department drive workspace

A department admin runs a drive from one screen, `/admin-dashboard/drives/[id]`,
with a tab per concern in the URL (`?tab=`): Overview, Eligibility, Eligible
Students, Registered Students, Applications, Recruitment Pipeline, Placement,
Activity. Only the open tab's data is loaded, so the eligibility evaluation over
a department runs only where it is needed. The old `/applications` route
redirects to the Applications tab.

- **Eligibility is never recomputed in the UI.** `getDriveStudents` judges every
  student of the department with the central evaluator (standing first, then
  department, then every rule); the Eligible and Registered tabs only filter
  what it returns (search, batch, eligibility, placement, application status).
- **Applications** filter by search, batch, stage and status through
  `getDriveApplications`, always inside the department scope; a filter value
  that is not valid is dropped, never passed on. Stages come from the drive's
  active pipeline — the UI names none of them.
- **One move implementation.** `moveApplication`
  (`features/applications/domain/move-application.ts`) holds every rule for
  moving an application; `updateApplicationStage` and the bulk action are thin
  callers. It has a `dryRun` that judges exactly like a real move and writes
  nothing.
- **Promotion rounds** (`actions/promote-applications.ts`) are the only way
  the Applications tab moves applicants; the table shows stage and outcome
  read-only. A round is one stage: `getPromotionRound` lists the applicants
  still IN_PROGRESS *at* that stage (`roundStageFor`: no stage = the first;
  an earlier pipeline version's stage = the active stage at or before its
  position), opening by default at the most advanced stage anyone is at. The
  admin ticks who goes through and may add details; `runPromotionRound` then
  moves the ticked to the next enabled stage (IN_PROGRESS) and marks everyone
  unticked at that stage REJECTED where they are. At the Offer stage the round
  is the **final selection**: the ticked become SELECTED (each placement
  created by `moveApplication`), and everyone else still in progress in the
  drive, at any stage, is marked REJECTED. The final round is refused unless
  the admin confirmed (`confirmFinal`) — the one sanctioned way to select
  several students at once; the Placement tab keeps its one-at-a-time select.
  The card sends a round in batches of `ROUND_BATCH_SIZE` (20), promotions
  before rejections, and every batch re-checks every applicant (scope, still
  in progress, at the round's stage) before `moveApplication` runs its own
  checks. Details — message, date/time (India time), venue/mode, meeting link
  (http(s) only), a private attachment — are written once per round as a
  `StagePromotion` (immutable) and every promotion or selection it made points
  at it (`ApplicationStageEvent.promotionId`); a later batch reuses it only if
  it belongs to this department's instance, this target stage and this admin.
  Students get a when/where summary in the notification and the details on
  *My Applications* while in progress or once selected at that stage. The
  attachment is a `STAGE_ATTACHMENT` private file: readable by its uploader,
  active admins of that drive's department, the Super Admin, and only the
  students a promotion carrying it moved (`lib/files/file-access.ts`). The
  internal `note` stays admin-only.
- **Bulk moves** (`bulk-update-application-stage.ts`, no longer used by the UI — promotion rounds replaced it) are two server steps:
  `validateBulkStageMove` (dry run: which would move, which would not, and why)
  then `bulkUpdateApplicationStage` (each application in its own transaction,
  every success and failure returned, one audit entry for the operation, at most
  100). Ids are looked up inside the caller's department and the named drive, so
  an id that is not theirs is "not found". SELECTED is refused in bulk: it
  creates a permanent placement, so it is made one student at a time.
- **Placing is confirmed.** Selecting an application creates the placement, and
  the UI always asks first (`PlacementConfirmDialog`): what is recorded, that it
  limits the student to higher-package drives afterwards, that history is kept, and
  an acknowledgement. The Placement tab lists applicants waiting at the Offer
  stage and the drive's placements (revoked ones included), with revoke.
- **Stage history** (`getApplicationStageHistory`) and **activity**
  (`getDriveOperationsActivity`) are read-only and department-scoped; activity
  is built from the audit log through this department's own applications and
  placements, so another department's activity on the same master drive never
  appears.
- **Super Admin** has `/super-admin-dashboard/placements`
  (`getGlobalPlacements`): every placement, read-only, filtered by department,
  company, batch, placement date, drive and student. Its filters arrive in the
  URL and are validated before they reach the query. The master-drive detail
  has a real Activity tab (`getDriveActivity`, from the audit log) and an
  applications drill-down that matches departments by code.

## Assignment and the drive lifecycle

```
MASTER DRIVE      DRAFT → PUBLISHED → ARCHIVED           (Super Admin)
DEPARTMENT DRIVE  ASSIGNED → CONFIGURED → PUBLISHED → CLOSED → ARCHIVED
                                                          (that department's admin)
and from any live state → CANCELLED → ARCHIVED
```

**Cancellation is a transition, never a deletion.** A department admin cancels
their own department drive; the Super Admin cancels one department's, or the
master (which cancels every live department drive of it). A reason is
required; `cancelledAt`, `cancelledById` and `cancellationReason` are
recorded (CHECKs require them on a cancelled row and forbid them elsewhere).
Cancelled drives take no applications, vanish from students' lists, and their
applications no longer move; applications, snapshots and stage history are
kept, and a student who applied still sees the drive, marked cancelled.
Applicants — and department admins, when the Super Admin cancelled — are
notified; the cancellation is audited.

**Deadline extension is controlled.** Only the Super Admin extends a published
department drive's deadline (`extendDepartmentDriveDeadline`): later only,
into the future, before the next stage date. It writes that department's deadline
override, audits old and new with a reason, notifies its applicants and
eligible students, and never touches application snapshots — each records the
deadline that applied when it was submitted.

**Assignment is one operation, and it owns both rows.** `assignDriveToDepartments`
creates, per selected department and inside one transaction, the eligibility
edge (`DriveEligibleDepartment`) *and* the instance (`DriveDepartmentConfig`) at
`ASSIGNED`. They are the same fact recorded at two levels and must never exist
without each other, which is why `setEligibleDepartments` is no longer called
directly by any write path — its delete-and-recreate would have orphaned
instances. It is idempotent: an already-assigned department is reported back,
never duplicated, and its existing instance is left untouched.

**Unassignment is protected.** `unassignDriveDepartment` refuses when that
department's students hold applications to the drive, and reports the count. An
application is a record of something a student actually did; unassigning is
never a back door to deleting it — the same reason `DriveApplication.drive` is
`onDelete: Restrict`. The drive update paths reconcile rather than replace, and
`findBlockedRemovals` is checked *before* any write so a blocked removal refuses
the whole edit instead of committing half of it.

**Administrative CLOSED is not "the deadline passed".** Open/closed by deadline
stays derived at read time via `getDriveStatus()` and is still never stored
(invariant 7 is untouched). CLOSED is a department deciding to stop intake — it
can happen before the deadline or long after one expired. A drive can be
PUBLISHED with an expired deadline, or CLOSED with a future one; both mean "no
new applications", for different reasons.

**Publishing is per department**, and it is what students' visibility hangs on.
`publishDepartmentDrive` sets `status = PUBLISHED`, `publishedAt`,
`publishedByUserId` and `lockedAt` together, then notifies eligible students in
**that department only** — releasing a central drive in one department must not
announce it to the others still configuring theirs
(`notifyEligibleStudentsOfDrive` takes a `departmentIds` narrowing that can
never widen past the assigned set).

**Locking is read from `lockedAt`, not from `status`** — deliberately, so an
instance that is later CLOSED or ARCHIVED stays locked. Students applied against
that content and the record has to keep matching what they were shown. The
contract, all in `domain/drive-lifecycle.ts`:

- **Instance, frozen after publish:** the application form
  (`DriveApplicationField` rows, snapshotted at publish). A submitted
  application stores its answers by field key, so changing the form afterwards
  would silently re-interpret history.
- **Instance, still editable after publish:** venue, reporting time,
  coordinator name/phone/email, seating allocation, PPT link, special
  instructions. These are operational logistics, not the offer — a room changes,
  a coordinator swaps. Freezing them would force a department to un-publish for
  a room change, which is exactly what the lock exists to prevent.
- **Master, frozen once *any* department has published:** role, JD (text and
  URL), min CGPA, max backlogs, deadline, next stage date, apply method, external
  URL, package, selection rounds. Changing one now would alter an experience
  students already acted on — an applicant could become retroactively
  ineligible. Compared value by value, so a Super Admin can still fix a logo.
- **Published = read-only for the department** (content, eligibility,
  batches, application form). The Super Admin keeps audited controls: the
  pipeline (`setPipelineAsSuperAdmin`), the deadline extension and
  cancellation. There is no unlock.
- **Recruitment stages are never locked.** `updateApplicationStage` writes
  `DriveApplication`, not the instance, so a drive can be run to completion
  without unlocking any application content.

All of it is enforced in the server actions. A disabled input is not a lock.

**Student reads are gated on the instance.** `getEligibleDrives` requires
`departmentConfigs: { some: { departmentId: <their own>, status: PUBLISHED } }`,
and `getDriveDetail` refuses a drive whose instance for that student's
department is not PUBLISHED — with one exception: a student who already applied
keeps access to their own application's drive after it is administratively
closed. ASSIGNED and CONFIGURED instances are half-built, and showing them would
put partially configured data in front of students.

## Department-specific drive configuration

The master holds the institution/company-level defaults. Each department
instance may override, for its own students only: role title, job
description, requirements, skills, next stage date, application deadline, selection
rounds, min CGPA, max backlogs, the application form, and logistics.

```
Master  ABC · Software Engineer · 8 LPA · CGPA 7.0
CSE     (role inherited)             · CSE JD · CGPA 7.5
IT      Backend Developer            · IT JD  · CGPA 7.0
ECE     Embedded Software Engineer   · ECE JD · CGPA 6.5
```

- **NULL on the instance means "inherit".** Overrides are nullable columns on
  `DriveDepartmentConfig`; the master row is never copied per department, and a
  value is stored only where a department deliberately differs. Company and
  package are not overridable.
- **`OVERRIDABLE_FIELDS`** in `domain/resolve-department-drive.ts` is the single
  map of master field → instance column. The resolver, the lock list and the
  admin UI all read it, so they cannot disagree about what is overridable.
  Resolution is `override ?? master` — `??`, so a 0-backlog or 0-CGPA override
  is honoured rather than falling back.
- **Every department-facing read decides on the resolved drive**: the student
  list and detail page, `applyToDrive`, the notification fan-out, the student's
  own applications list, stage-change notifications, the admin's drive list and
  the admin's live preview (which runs the same resolver client-side on the
  unsaved form). A path that reads the master instead silently applies the
  wrong department's bar.
- **The listing no longer prefilters CGPA, backlogs, deadline or role in SQL.**
  Those are overridable, so a master-based prefilter would under-match — a
  department lowering the bar to 6.5 on a 7.0 master would lose its 6.8
  students before the resolver saw the drive. SQL narrows on exact membership
  only (assigned to the department, its instance PUBLISHED, master not
  ARCHIVED); the rest is decided in JS on resolved values, over one
  department's published drives.
- **Isolation.** `saveDriveDepartmentConfig` writes one row keyed by
  `(driveId, <session department>)` and has no path to the master `Drive` row.
  Override input is three-state: absent leaves the stored value untouched,
  `null` clears back to inheriting, a value sets it. Dates are validated on
  resolved values, so an override on one date must agree with the inherited
  other.
- **Locking** (from the lifecycle) now freezes every content override, not just
  the application form. The form comparison uses what students of that
  department actually see (see "The application form is per department"), so a
  logistics-only save on a published drive whose form was never customised is
  not mistaken for a form change.
- **Historical data is preserved.** The migration is additive; every existing
  instance has every override NULL and resolves to exactly its previous values.

## Eligibility is a rule engine

Eligibility is a set of relational rules per department instance, evaluated by
**one** pure function. The drive list, the detail page and its checklist,
`applyToDrive` and the notification fan-out all decide through it, via the
facade in `features/drives/queries/drive-eligibility.ts`; there is no second
implementation anywhere, so a student can never be shown a drive the apply
action refuses, or notified about one the list hides.

```
DriveEligibilityRule { driveId? | driveDepartmentConfigId?, ruleType, operator,
                       numberValue? | listValue[] }
```

- **The catalogue is the grammar** (`domain/eligibility-rules.ts`). Every rule
  type maps to a column the Student model actually has: CGPA, active and past
  backlogs, 10th / 12th / diploma / "12th or diploma" percentage, current
  semester, batch year, entry type, and skills. Each type has fixed operators
  and exactly one value kind, so "CGPA ≤ 7" cannot be expressed. Gender and
  per-semester SGPA are deliberately absent. Department is not a rule — it
  decides *whose* rule set applies.
- **Ownership and shape are enforced in the database** by two CHECK constraints
  (in the migration SQL, since Prisma cannot express them): exactly one owner,
  exactly one value column. Per-type validity is enforced at the write
  boundary by `domain/eligibility-rule-schema.ts` — operator allowed for the
  type, bounds, integers, decimals, real years and entry types, no duplicate
  `(type, operator)`, coherent semester ranges.
- **Master defaults, per-type department override.** A department rule of a
  type replaces the master's rules of that type for that department only; every
  other master rule is inherited (`resolveEligibilityRules`). A department
  cannot *delete* a master rule of another type, only override it.
- **Missing is never zero.** A diploma student has no 12th record; a 12th rule
  fails with "no 12th record", never with "0% < 60%" (invariant 11).
- **Subjects come from records only.** `toEligibilitySubject` builds from
  server-loaded rows; nothing in a request is ever evaluated. The facade types
  *require* the student's skills and the drive's resolved rule set, so a caller
  that forgot to load either does not compile.
- **The pipeline (Phase 5, Items 7–8)** — `evaluateEligibility` decides, in
  order: standing (approved, not placed, opted in; stops) → department
  (stops) → application window (when the caller asks; `getDriveStatus`) →
  batch (the BATCH_YEAR rule, on `expectedPassoutYear`) → **final year**:
  semester 7 or 8, i.e. `yearLevelFor(expectedPassoutYear, now)` is
  FOURTH_YEAR — derived from the batch and the July 1 cycle, never from the
  semester a student types, so a promotion or a drop moves it with no write →
  **required marks**: `SemesterMark` rows for semesters 1–6 (3–6 for lateral
  entry; `FINAL_YEAR_REQUIRED_MARKS_THROUGH`) → every other rule. It returns
  `eligible`, stable `codes` (WRONG_DEPARTMENT, WRONG_BATCH, WRONG_SEMESTER,
  MISSING_REQUIRED_MARKS, BELOW_CGPA, ACTIVE_BACKLOG_LIMIT,
  APPLICATION_NOT_OPEN / _CLOSED, …), the student-facing `reasons`, the
  `requirements` and the rule `results`. The checklist and the application
  snapshot show the requirements beside the rules. Semester 8's extra marks
  requirement (semester 7) is not confirmed and not enforced.
- **Profile save re-checks (Item 7).** Every student profile action (and
  either opt-in change) calls `afterStudentProfileSave` after it commits:
  `notifyNewlyEligibleDrives` loads the student's department's published
  drives (`domain/student-drive-candidates.ts`, shared with the drive list),
  decides each exactly, and delivers "New Drive Available" with dedupe key
  `drive-published:<driveId>` — the publish fan-out's key — so the
  (userId, dedupeKey) unique index makes it one notification per student per
  drive, however many saves or publishes. Visibility needs no write: the list
  evaluates on every read. Best-effort: a failure never fails the save.
  The same notification goes out when eligibility changes without a save:
  the new final-year batch when the July 1 cycle is recorded
  (`notifyNewlyEligibleDrivesForBatch`, from `ensureAcademicCutoverRecorded`
  and the cutover script), and a student whose drop is undone.
- **SQL narrows on membership and lifecycle only** — assigned to the student's
  department, instance PUBLISHED, master not ARCHIVED or CANCELLED
  (`studentDriveCandidateWhere`) — and loads both rule sets in the same query.
  Every rule is decided in JS on the resolved set.
- **Locked with the instance.** A published instance's rule set cannot change
  (compared as a set, order and list-case insensitive); the master's extra
  default rules freeze once any department has published.
- **The student's explanation is a reading, not a second judgement.**
  `buildEligibilityChecklist` (`domain/eligibility-checklist.ts`) turns an
  evaluation into rows (MET / NOT_MET / MISSING, never a failing score for a
  value the student does not have) and a verdict (ELIGIBLE, PROVISIONAL on a
  self-reported record, or NOT_ELIGIBLE); a standing block is the only row
  shown. `getDriveDetail` throws `DriveIneligibleError` (an
  `AuthorizationError` carrying the student's own checklist) only for a drive
  published to the student's department; any other refusal stays generic and
  reveals nothing about the drive.
- **Legacy compatibility.** `Drive.minCGPA` / `maxActiveBacklogs` and their
  instance overrides are kept and dual-written as mirrors of the CGPA and
  ACTIVE_BACKLOGS rules, in the same transaction. If a drive somehow has no
  stored rule of those two types, `withLegacyRules` derives it from the column;
  a stored rule always wins. Remove both when the columns are dropped.

## The master skill list is a moderation queue, not a second identity system

`features/skills/` (Item 3). One shared catalogue (`Skill`: `name`,
`normalizedName`, `skillType`, `status` PENDING/APPROVED), offered by every
student's autocomplete once APPROVED — Technical and Soft are the same table,
distinguished by `skillType`, exactly like `StudentSkill`.

- **One place a name becomes a Skill row: `matchOrCreateSkill`.** Matched by
  `(normalizedName, skillType)` — case- and edge-space-insensitive, exact
  otherwise — against *any* status; a miss creates a new PENDING row,
  attributed to the requesting student, inside the same transaction as their
  own `StudentSkill`. There is no separate "propose a skill" step: typing an
  unmatched name *is* the proposal, and it shows on the student's profile
  immediately, tagged pending — nothing waits on the Super Admin for that.
  Two students requesting the same new name at once race on
  `Skill_normalizedName_skillType_key`; the loser's insert fails `P2002`,
  caught and turned into an ordinary match, so it is always one Skill row and
  one notification, never two.
- **`StudentSkill.skillName` stays the source of truth for everything that
  already reads it** — the eligibility engine's SKILL rule, every display —
  so nothing that consumes a student's skills needs to know the master list
  exists. `skillId` is the reference; a legacy row from before this table
  existed has one too, backfilled by the migration (never left null except
  where an admin later clears it). Only the profile edit screen joins
  `skill.status` at all, to show a "pending" badge.
- **Reject deletes; there is no REJECTED status.** `StudentSkill.skillId →
  Skill.id` is `ON DELETE CASCADE`, so removing a rejected skill from every
  profile that had picked it up is the foreign key doing it, not a second
  write a reject action could forget or a status a stale UI could keep
  showing. A rejected name is free to be typed and reviewed again, from
  nothing.
- **Approve only ever adds a name to the list.** Nothing about a student who
  already holds a skill changes when it is approved or rejected while
  PENDING — approving does not retroactively grant it to anyone, rejecting
  removes it only from whoever already has it.
- **One shared list, reviewed from the admin panel.** One review queue
  (`/admin-dashboard/skills`, `requireDepartmentAdmin`), matching the
  tracker's "master skill list" being singular — any active department
  admin sees and can act on the same queue, not just their own department's
  requests. The requesting student's own department admins are notified once
  per pending skill (`SKILL_PENDING_REVIEW`, `DEPT_ADMIN` audience, deduped
  by skill id), however many students request the same unmatched name while
  it waits — not a broadcast to every department.

## The application form is per department

Before publishing, a department admin decides exactly which fields its students
see on the application, which are required, and which they may edit. The form
is relational:

```
DriveApplicationField { driveId? | driveDepartmentConfigId?, fieldKey, label,
                        source, category, description?, isRequired, isEnabled,
                        sortOrder, permission (READ_ONLY | EDITABLE) }
```

- **Whole-form resolution, rows first** (`resolveApplicationForm` in
  `domain/application-form.ts`): the department's rows → its legacy JSON →
  the master's rows → the master's legacy JSON → the catalog default form. A
  department that configured its form owns all of it, as the legacy
  `config.applicationFields ?? drive.applicationFields` did. Every reader —
  the student list and detail page, `applyToDrive`, the admin panel and its
  preview — goes through `resolveDepartmentApplicationForm`, which *requires*
  both `formFields` relations so a caller that forgot to load them does not
  compile.
- **A closed vocabulary.** A key is a catalog key or `custom_<a-z0-9_>`;
  nothing else is ever stored. Catalog labels, sources and categories come from
  the catalog, never the client. A catalog field may only take a permission
  it allows — the registrar records (CGPA, roll number, department, backlogs…)
  are read-only only; `EDITABLE_CAPABLE_KEYS` in the catalog lists the rest. A
  custom question is always student input and always editable. Enforced by
  `applicationFormSchema` at every write and by five CHECK constraints in the
  migration (one owner, safe key pattern, custom ⇒ student input + editable,
  label present, non-negative order).
- **The browser is never trusted.** `applyToDrive` rebuilds the form from the
  database and the student's own profile and judges the submission with
  `validateApplicationSubmission`: a read-only value always comes from the
  profile (anything submitted for it is ignored), a required read-only value
  missing from the profile refuses the application ("add it to your profile
  first"), a required editable field must be non-empty, what the student typed
  must be well-formed (links, emails, phone), and unknown or disabled keys are
  dropped. `submittedDetails` stores the effective value of every enabled
  editable field.
- **Locking.** A department's form freezes when its instance is published
  (`lockedAt`). `publishDepartmentDrive` snapshots an inherited form into the
  department's own rows in the same transaction, so a later change to the
  master's default can never reach students who applied. A central drive's
  default form freezes once any department has published. A department-owned
  drive is published the moment it is posted, so its form freezes on the first
  application instead. Compared with `applicationFormKey` — the enabled fields
  in order with label, requirement, permission and source — so resubmitting an
  unchanged form with a logistics edit goes through.
- **The admin preview is the student card.** `buildPreviewReviewRows` and
  `buildApplicationReviewData` group by the same rule (configured permission;
  registrar keys shown as institutional records), and the preview runs on the
  unsaved form.
- **Legacy compatibility.** `Drive.applicationFields` /
  `DriveDepartmentConfig.applicationFields` are kept and dual-written by
  `writeMasterForm` / `writeDepartmentForm` in the owning transaction (the JSON
  now carries `permission`). `parseLegacyApplicationFields` reads them
  defensively: unknown, unsafe or duplicate keys are dropped and reported, a
  stored permission is honoured only if the key allows it. Remove both with
  the columns.

## The academic year is derived; a drop is a recorded transition

```
Student.expectedPassoutYear ──► yearLevelFor(passout, now)   FIRST … FOURTH_YEAR | GRADUATED
StudentDrop { previous/new passout year, previous/new level, academicYear,
              reason, droppedBy/At, undoDeadline (+48h), undoneAt/By, undoReason }
AcademicCycleCutover { academicYear (PK), finalYearPassout, effectiveFrom,
                       recordedBy/At, graduated/fourth/third-year counts }
```

- **Year level is never stored.** `features/students/domain/academic-year.ts`
  derives it from the expected passout year and the academic cycle, which
  turns at the start of July 1, India time ("after June 30"): from then the
  batch passing out this calendar year is GRADUATED and next year's is
  FOURTH_YEAR. There is no year-level column to disagree with the batch. Every
  screen that shows a year reads `yearLevelFor` — the old "semester / 2"
  calculations on the student drives page, the profile header and the Super
  Admin directory were replaced — and `StudentAcademic.currentSemester` stays
  a separate, student-reported fact, **limited to the two semesters of the
  year the batch is in** (below).
- **Academic record rules** (2026-09-26) live in one pure module,
  `features/students/domain/academic-standing.ts`, read by the profile form,
  both save actions and profile completion:
  - Current semester ∈ `allowedCurrentSemesters(entryType, expectedPassoutYear)`
    (1st year → 1/2 … 4th year → 7/8, graduated → 8, unknown batch → any).
    A value saved last year is "stale" after July 1: flagged on the form,
    counted as unfilled in profile completion, refused by the save action.
  - Semester results only for finished semesters (first studied … current−1);
    `updateSemesterMarks` enforces it against the stored current semester.
  - `StudentAcademic.currentCGPA` is **nullable**: null until a semester has
    finished (`isCgpaExpected`), required after. A CGPA rule fails a student
    with none ("add your current CGPA"); applying is refused without one.
  - Once every finished semester has an SGPA, the CGPA must lie between the
    lowest and highest SGPA (`cgpaConsistencyProblem`).
  - Pre-college scores: a board CGPA is stored as its percentage (× 9.5,
    `utils/score-conversion.ts`) in `*Percentage`, with the entered CGPA in
    `tenthCgpa` / `twelfthCgpa` / `diplomaCgpa` (null = entered as %).
    Eligibility keeps comparing percentages.
  - Entry type and batch are always read from the stored `Student`, never the
    request (`updateAcademicInfo`).
- **Annual promotion needs no write,** so it cannot run halfway and cannot
  promote anyone twice. The cutover is a ledger: `recordAcademicCutover` writes
  one `AcademicCycleCutover` row per cycle (the primary key makes a second run
  write nothing) with an audit entry. CampusHire has no scheduler, so it runs
  on the first Super Admin dashboard visit of the cycle
  (`ensureAcademicCutoverRecorded`); `scripts/record-academic-cutover.ts` runs
  the same function from a cron.
- **A drop is one transaction** (`dropStudent`): the passout year moves one
  later by compare-and-set, a `StudentDrop` row records the state before and
  after, and an audit row records the act. The level moves back a step because
  it is derived from the year. A reason is required.
- **Once per academic year** (`droppedThisCycle`): a student can be dropped
  at most once in a cycle (July 1 – June 30). `dropStudent` refuses a second
  standing drop in the same cycle; an undone drop does not count, and the
  batch compare-and-set stops two admins dropping at the same moment.
- **Undo is a window, not a history editor** (`undoStudentDrop`,
  `decideUndo`): within 48 hours, once, and only while that drop's year is
  still in force — so the latest drop must be undone first. A trigger makes
  the row immutable apart from that single undo; CHECKs fix the window at
  exactly 48 hours, require the undo inside it, and require the batch to move
  exactly one year. Outside the window a drop is permanent.
- **Drop count is derived** — the student's drops not undone
  (`utils/drop-count.ts`: `ACTIVE_DROPS_WHERE`, `countActiveDrops`).
- **Who.** A department admin, for their own students only — the Super Admin
  cannot drop or undo. Not found and not yours read the same. The admin
  roster has a Drop button per row and a Year filter (All / 3rd / 4th, via
  `passoutYearForLevel`). A student with drop history cannot be
  deleted (`Restrict`), and retiring a promoted account refuses such a record.
- **Later readers** — the batch filter, drive eligibility, semester filtering,
  the Super Admin directory — consume `expectedPassoutYear`, `yearLevelFor` and
  `ACTIVE_DROPS_WHERE`, and re-implement none of them.

## Placement and the higher-package exception

```
StudentPlacement { studentId, source: APPLICATION | MANUAL, applicationId?,
                   driveId?, companyName, roleName, packageOffered?,
                   packageDisplay?, placedAt, recordedById?,
                   revokedAt?, revokedById?, revokeReason? }
```

- **Created two ways, both by a department admin.** Marking an application
  SELECTED (`updateApplicationStage`) creates an APPLICATION placement in the
  same transaction, with the company, package and the role *as that
  department ran it*. `recordManualPlacement` records an off-campus offer
  (MANUAL). Both are scoped to the admin's own students and audited.
- **Placement requires a drive-specific exception.** Without an authoritative
  package decision, placed students stop at the standing check. SQL verifies
  every active offer, calculates the highest confirmed baseline and exact
  threshold, and grants only a strictly higher confirmed candidate package.
  Qualifying students continue through every ordinary rule. Existing admission
  snapshots grandfather the package gate at final selection, while current
  academic verification remains mandatory. See `docs/guides/package-upgrade-policy.md`.
- **Existing applications are untouched.** A student placed while other
  applications are in progress keeps them, with their snapshots and audit
  history; the admin applications table marks them "Placed elsewhere". Only
  new applications are blocked.
- **History, not state.** A trigger refuses any change to a placement except
  its one-time revocation (when, by whom, and a reason of at least five
  characters — a CHECK). A SELECTED application is final (the application
  trigger refuses moving it), so the only correction is revoking the
  placement, by the student's department admin or the Super Admin. Nothing
  deletes a placement; retiring a promoted student's record is refused while
  it holds any placement history.
- **Reads.** Department admin: history, record and revoke in the student
  dialog. Super Admin: placement state and companies across the institution,
  and revoke. Student: a read-only card on the dashboard. Every count and
  roster uses `placement-status.ts`, including the raw-SQL reports via
  `placedStudentSql`.
- **Migration.** Every SELECTED application was backfilled into a placement in
  the migration itself, so the placed set was identical before and after
  (verified: 235 placements, the same 193 students).

## Batch targeting

Which batches a drive is open to is the drive's `BATCH_YEAR IN (…)` eligibility
rule on `Student.expectedPassoutYear` — not a second store — evaluated like every other
rule (`domain/batch-targeting.ts` only reads and writes that rule). The
picker offers the batches (passout years, shown by their label) students actually have, with
counts — a department's (`getDepartmentBatchYears`) for its own drives and
configuration, the institution's (`getInstitutionBatchYears`) for the Super
Admin's central drive, where batches are optional and become the master's
BATCH_YEAR rule every assigned department inherits. Nothing is hard-coded or
typed in: the server refuses any year no student holds unless the drive
already targeted it (`unavailableBatchYears`), and a central drive's extra rules
may not carry BATCH_YEAR themselves — batches have one entry point.

- **Required before publishing.** `publishDepartmentDrive` refuses a drive
  whose effective rule set (the department's, else the master's) targets no
  batch. A department-owned drive is published when posted, so its create and
  edit forms require at least one batch (`checkDriveFormForRole`).
  Instances published before this rule keep publishing to every batch.
- A student whose batch is not on record fails a batch rule — it never passes
  by default.
- The department admin's **eligible-student list**
  (`getDepartmentDriveEligibleStudents`) evaluates every student of the
  department on the saved configuration through the same evaluator, with the
  reasons the rest are not eligible and how many are excluded as placed.

## Recruitment pipelines are configured and versioned

```
DriveDepartmentConfig ── RecruitmentPipelineVersion (v1, v2 …; one ACTIVE)
                              └── RecruitmentStage (name, stageType, order,
                                  description, instructions, visibility,
                                  scheduledAt, location, isEnabled)
DriveApplication.currentStageId ──► RecruitmentStage
ApplicationStageEvent (from/to stage, from/to status, version, actor, note)
PipelineChangeRequest (base version, proposed stages, reason, PENDING →
                       APPROVED | REJECTED, requester, reviewer)
```

- **Per department drive, nothing hard-coded.** Each department drive's
  pipeline is Application → any typed rounds → Offer
  (`features/recruitment/domain/pipeline.ts`, `validatePipelineStages`).
  Stage types: APPLICATION, APTITUDE, CODING, GROUP_DISCUSSION,
  TECHNICAL/HR/MANAGERIAL_INTERVIEW, PRESENTATION, ASSESSMENT, OFFER, CUSTOM.
  Counts (`getDriveRecruitment`) are grouped by configured stage; no stage
  name appears in code.
- **Versions, not edits.** A version and its stages never change (triggers);
  a change is the next version, the previous one SUPERSEDED, exactly one
  ACTIVE (partial unique index). `createPipelineVersion` is the only writer,
  and mirrors stage names into the legacy `selectionRounds`.
- **Applications keep their history.** An application points at the stage it
  is in, in whatever version. It may take an outcome where it stands; the next
  move goes to a stage of the **active** version, and it joins that version.
  Every move writes an `ApplicationStageEvent` with the version.
- **Moves are checked on the server** (`updateApplicationStage`,
  `validatePipelineTransition`): the stage id must belong to this
  department's instance of this drive, to the active version (or be the
  current stage), be enabled; SELECTED only at an Offer stage; a selection is
  final; nothing moves into WITHDRAWN. The legacy `stage` enum is
  dual-written (`legacyStageFor`).
- **Who changes a pipeline.** Before publishing: the department admin, directly
  (`saveDraftPipeline`). After publishing: the department admin can only
  propose (`proposePipelineChange`, reason required, one PENDING per drive);
  the Super Admin approves or rejects (`reviewPipelineChange`) — never their
  own request (also a CHECK), and approval is refused if the pipeline moved on
  since the proposal. Rejection leaves the pipeline untouched. The Super Admin
  may also set a pipeline directly (`setPipelineAsSuperAdmin`, audited;
  no UI yet). Selection rounds cannot be changed around this: the drive forms
  refuse a rounds change once a pipeline exists.
- **Creation.** Version 1 is built from the drive's selection rounds
  (`pipelineFromRounds`) when a department drive is published, when a
  department posts its own drive, or — as a fallback — when the first
  application arrives. Existing data was backfilled
  (`scripts/backfill-recruitment-pipelines.ts`).
- **Students only read**: the stage name if the stage is visible to students,
  otherwise "In progress"; the drive page lists the visible stages.

## An application is server-decided, final, and reproducible

`applyToDrive` is the only student write path to `DriveApplication`, and it
decides everything from the database — nothing in the request but the drive
id, the editable answers and the consent is read, and those only as input to
be validated:

1. The input shape (drive id, string answers, boolean consent).
2. An authenticated student with a profile.
3. **Standing**, from the evaluator itself (`evaluateStanding`), before the
   drive is even loaded: registration approved, then **not placed** — a
   placed student stops here — then opted in. See "Placement is permanent
   exclusion".
4. The student's department has an instance of the drive, it is PUBLISHED,
   and the master is not ARCHIVED.
5. Eligibility on the department's resolved rule set — department membership,
   batch (`BATCH_YEAR` rules), CGPA, backlogs, skills — and its own deadline.
6. No existing application (and the `(studentId, driveId)` unique constraint).
7. Consent is `true`, and — when the client says which declaration it showed
   — it is the current `APPLICATION_DECLARATION.version`.
8. The department's application form, rebuilt from the database
   (`validateApplicationSubmission`).

**One transaction** then writes the application, its
`DriveApplicationSnapshot` (nested create) and two audit rows (APPLY, and the
snapshot's CREATE, via `createAuditLogInTransaction` as the student). Any
failure rolls all of it back; the notification is sent only after commit.

**The snapshot** (`features/applications/utils/application-snapshot.ts`) is a
versioned JSON document, one per application:
- the student facts eligibility read: CGPA, backlogs, percentages, semester,
  batch, entry type, department, skill names;
- placement at submission;
- the effective rule set with its source, and each rule's result;
- the form (fields, permissions, origin) with the value of every field as
  recorded, the submitted answers, and the declaration version and time;
- the drive content as this department ran it, plus the master id, the
  department-drive id, its status, publish/lock times and `updatedAt`s.

Three hashes — form (`applicationFormKey`), eligibility (`ruleSetKey`) and
drive content — sit in columns so snapshots can be compared without parsing.
Nothing the form did not ask for is stored (no date of birth, address or
contact details unless the department put them on the form).

**Revisions without a revision table.** The snapshot carries the resolved
content, not a pointer to it, so it stays reproducible whatever later happens
to the drive, its rules, its batch targeting, its form or the student's
profile. The publish lock and the snapshotted department form (earlier
phases) already stop most of that from changing; the snapshot covers the rest.

**Immutable in the database, not only in code.** A trigger refuses any UPDATE
of a submitted application's `studentId`, `driveId`, `appliedAt`,
`snapshotCgpa`, `snapshotBacklogs`, `submittedDetails`,
`consentAcceptedAt` or `createdAt` — from Prisma or raw SQL. `stage`,
`status`, `stageUpdatedAt` and `stageUpdatedById` stay writable for
`updateApplicationStage`. A second trigger refuses any UPDATE of a snapshot.
DELETE is not blocked: an application still goes with its student's cascade.
CHECKs: payload is a JSON object, `schemaVersion ≥ 1`, and a SUBMISSION
snapshot must carry all three hashes.

**History before snapshots.** Every application that predates the table has a
BACKFILL snapshot built from only the inline columns recorded at submission,
with `notCaptured` listing what was not (rules, form, drive content,
placement, batch). It never reconstructs those from today's data.
`getApplicationRecord` reads the snapshot and falls back to the inline
columns (`origin: LEGACY_COLUMNS`), and is scoped: the student's own, a
department admin's own applicant on a drive they run, or a Super Admin.

## Action-required dashboards, exports and reminders

- **Action items are computed, never stored.** `features/dashboard` builds each
  role's "Action required" panel from current state on every render, so an item
  vanishes the moment the thing it asks for is done — a profile completed, an
  application submitted, a request decided — and cannot be stale. The pure
  builders (`action-items.ts`) hold the rules: urgent leads, a long list is
  grouped, a closed deadline or a submitted application is never listed. The
  department admin's and Super Admin's queries take no id from a request and
  are scoped by their authority; the student's eligible drives arrive already
  judged by the evaluator, so nothing is re-derived. "Ready to publish" asks
  `evaluateDepartmentDriveReadiness`, the same check the Publish button and the
  ready-to-publish notification use.
- **One CSV formatter.** `lib/csv-format.ts` (`csvCell`, `rowsToCsv`) is the
  only place a value becomes a CSV cell and the only place a spreadsheet
  formula is defused. The browser download (`lib/csv-export.ts`) and the
  server export both use it; there is no second export library.
- **An export is a dataset name, never a query.** `exportDriveDataset` takes
  one of eight datasets (eligible, applicants, shortlisted, test, interview,
  selected, rejected, placed) and decides everything else: who is asking (live
  authorization), that the drive is theirs (a drive they do not run reads as
  not found), which rows (a department admin's are always their own
  department's, whatever the request says), and which columns (an allowlist per
  dataset and role — no ids, credentials or document links). "Eligible" comes
  from the central evaluator and is a department admin's export, because
  eligibility is decided per department. Oversized exports are refused, not
  truncated, and every export is audited (who, dataset, scope, row count).
- **The department placement report** (`exportDepartmentReport`, roadmap
  1.3) is a department admin's Excel/CSV of the Reports page: the funnel comes
  from `getDepartmentInsights` (so file and page agree), each metric carries
  its denominator and definition (`domain/placement-report.ts`), a rate with
  no denominator is "n/a", and rows are aggregates per drive, never students.
  Excel cells are values, never formulas. Rate-limited and audited like every
  export.
- **Bulk stage moves** are unit 6's validate-then-apply (`moveApplication`
  underneath, per-application results, SELECTED refused); the one audit entry
  now names the operation, drive, department, target/moved/failed counts.
- **Reminders are the existing notification machinery.** "Remind eligible
  students" is a keyed fan-out (`sendDeadlineReminder`): the same audience as
  the publish announcement (evaluator, department, batch, placement
  exclusion), the same per-student key as the automatic closing-soon reminder —
  so nobody is reminded twice — and at most one per drive per department per
  day. Applicants are left out; a closed, unpublished or cancelled drive
  cannot be reminded about. It is recorded, retried and audited like any other
  fan-out.

## A submitted application can be read back exactly as it was

The snapshot is not an archive nobody opens. `getApplicationRecord` is the one
authorized read — the student's own, an applicant from the admin's own
department on a drive they run, or any for the Super Admin, with not-found and
not-yours saying the same thing — and `domain/submission-record.ts` turns it
into what a person sees: the answers under the labels the student was shown,
which of them came from the profile rather than being typed, and **the
eligibility criteria as they stood at submission**, never as the drive's rules
stand today. A drive republished under a different rule set therefore cannot
rewrite the history of who was eligible under the old one. The document is read
defensively — it was written by an older version of this code — so a missing
piece reads as "not recorded" rather than throwing inside a table row, and
`origin` always says whether it was recorded at submission, reconstructed
later, or predates snapshots entirely. It also reads the recorded decision
(eligible / provisional / not eligible, and the academic verification it
rested on) and marks a criterion recorded with no value as *missing* rather
than failed, using the same `criterionStatus` as the student's checklist.

## The Clerk webhook is the one unauthenticated entry point

`/api/webhooks/clerk` is the only route a stranger can POST to, so it refuses
before it reads: no Svix headers, a signature that does not verify, or no
configured `CLERK_WEBHOOK_SECRET` each return without touching the database.
Past that it is deliberately dull — it looks the account up by `clerkId`
(updating it on a retry, creating a `STUDENT` otherwise), so Clerk's retries
cannot create a second account. **A webhook promotes nobody.** The public
metadata on the event is passed to `applyAdminInvitation` as evidence, never
applied as fact; only an open invitation for that address and department can
make an admin. The role is then mirrored into Clerk's metadata for the
middleware, best-effort: the database is the authority, so a failed mirror
never loses the account. Since Security Unit 02 (SEC-002/SEC-010): an email
already on another account is **refused, never re-linked**; `user.deleted`
**deactivates** the account (never deletes it); and a failed write returns
**500** so Svix retries it — every handler is idempotent.

## Identity binding and deactivation (SEC-002 / SEC-010)

- **A Clerk identity is bound to a `User` by `clerkId` only — never by email.**
  `resolveCurrentAccount` (`lib/auth.ts`) and the webhook apply the same rule:
  a new identity with a new email gets a new `STUDENT` account; a new identity
  whose email (case-insensitive) is already on any account — student, department
  admin, Super Admin, or deactivated — is **refused** and nothing is written.
  The new identity inherits no role, department, student record or status.
  Legitimate re-binding (Clerk account deleted and recreated, instance swap) is
  an explicit, audited operator step: `scripts/relink-clerk-identity.ts`
  (requires an active Super Admin, the old identity gone at Clerk, and the new
  one's email verified by Clerk; dry run unless `--confirm`).
- **Accounts are deactivated, never deleted.** `User.disabledAt` /
  `disabledReason` (`CLERK_ACCOUNT_DELETED` | `DISABLED_BY_SUPER_ADMIN`) /
  `disabledById`. `getCurrentUser` refuses a deactivated account
  (`AccountDisabledError`), so every `require*` helper does; `getOrCreateUser`
  returns null for it, so every non-throwing check does too. Layouts send it to
  `/account-unavailable` (a convenience; the helpers are the protection).
- This is the **account** switch. `DepartmentAdmin.status` remains the
  department-admin **authorization** switch (a disabled admin can still sign in
  to see why); the two do not overlap.
- Super Admins deactivate/reactivate accounts with
  `features/admin-accounts/actions/set-account-status.ts`
  (`domain/account-deactivation.ts`): never yourself, never the last active
  Super Admin (checked in a SERIALIZABLE transaction); live Clerk sessions are
  ended. An account deactivated because its Clerk identity was deleted is not
  reactivated there — it needs the relink script.
- `Student.user` is `onDelete: Restrict` (was Cascade): a `User` delete can no
  longer take the student record and, through it, applications, snapshots,
  stage events and placements. No app code deletes users.
- **Only a verified email opens an account.** `resolveCurrentAccount` and the
  webhook's `user.created` refuse a new identity whose primary email Clerk has
  not verified (`isVerifiedEmail`: `verification.status === "verified"`),
  *before* any email lookup — so an unverified sign-in cannot learn which
  addresses have accounts. State `email-unverified` → `EmailUnverifiedError`
  → `/account-unavailable` ("verify your email"). `user.updated` takes a new
  email only once verified and not held by another account; otherwise the old
  one stays. Existing, already-bound accounts are unaffected.
- **Role and department never come from sign-up data.** A new account is
  always `STUDENT`; the only promotion is `applyAdminInvitation`, which is
  handed Clerk's server-set `publicMetadata` (never the user-writable
  `unsafeMetadata`), requires an open invitation row for that exact address
  *and* department (or, for a verified address with no invitation metadata,
  for that exact address), and writes the department from the stored
  invitation row.
- **Identity invariants in the database** (migration
  `20261006000000_identity_integrity`): `clerkId` NOT NULL + UNIQUE + CHECK
  not blank (one identity ↔ one account); `User_email_lower_key`, a UNIQUE
  index on `LOWER(email)` (one account per address, case-insensitively — an
  expression index, so it lives in the migration SQL only, like the partial
  unique indexes).
- **History is RESTRICT, not CASCADE, on every identity path:**
  `DriveApplication.student` (and through it snapshots and stage events),
  `StudentPlacement.student`, `DepartmentAdmin.user`, `Student.user`,
  `AuditLog.user`. Still CASCADE, deliberately: a student's own profile rows
  (academic, skills, projects, …) when a history-free record is retired;
  `Notification` / `NotificationPreference` / `StudentAccessRequest` for a
  user (delivery state, not records — decisions are audited); snapshot and
  stage events under their application (one aggregate, and an application can
  no longer be removed through its student).
- **The Clerk webhook verifies the raw body, then parses it.** `req.text()` is
  verified byte for byte; the event is `JSON.parse` of those verified bytes —
  never `verify()`'s return value, which svix 2.x does not provide (reading
  `.type` off it crashed every genuine delivery). A signed body that is not an
  event → 400; a failed write → 500 so Svix retries; handlers are idempotent,
  so retries and duplicates converge. `user.deleted` on an account a Super
  Admin had already deactivated keeps its `disabledAt` and records reason
  `CLERK_ACCOUNT_DELETED`, which `reactivateAccount` refuses.

## Security response headers (SEC-006) and the image allowlist (SEC-022)

- **One module:** `lib/security/headers.ts` (pure — runs in the Edge
  middleware, `next.config.ts` and tests). Two kinds of header:
- **Static, on every response** (`next.config.ts` → `staticSecurityHeaders`,
  source `/:path*`): `X-Frame-Options: DENY` + enforced CSP
  `frame-ancestors 'none'; base-uri 'self'; object-src 'none'` (nothing may
  frame CampusHire, not even itself); `X-Content-Type-Options: nosniff`;
  `Referrer-Policy: strict-origin-when-cross-origin`; a `Permissions-Policy`
  turning off every capability the app does not use (camera, microphone,
  geolocation, payment, USB, Bluetooth, sensors, HID, serial, MIDI, display
  capture, XR, topics — clipboard and WebAuthn are left alone, the
  app's copy buttons and Clerk passkeys use them) and `autoplay=(self)` (the
  landing page's intro video — now opened only from "Watch introduction" — may start playing on its own; nothing embedded can); HSTS `max-age=63072000` in
  production only, **without** `includeSubDomains`/`preload` (those commit a
  custom domain's other subdomains; Vercel already sends them on
  `*.vercel.app`). `poweredByHeader: false`.
- **Per request, nonce-based** (`middleware.ts` → `contentSecurityPolicy`):
  every request gets a fresh 128-bit nonce. It is passed to Next.js (request
  header `content-security-policy-report-only` by default (or
  `content-security-policy` when `CSP_ENFORCE=true`), from which Next stamps its
  scripts) and to Clerk (`x-nonce`, read by `<ClerkProvider dynamic>` in
  `app/layout.tsx`, which stamps clerk-js and its `<style>`). Every response
  the middleware returns — redirects included — carries the policy.
  - `script-src 'self' 'nonce-…' 'strict-dynamic'` + Clerk FAPI + Turnstile
    (host fallbacks for CSP2 browsers). **No `'unsafe-inline'`**;
    `'unsafe-eval'` in development only.
  - `style-src-elem 'self' 'nonce-…'`; `style-src-attr 'unsafe-inline'` — the
    one deliberate inline allowance: 2,000+ `style={…}` attributes cannot
    carry a nonce, and styles cannot run script.
  - `img-src 'self' data: blob: https://img.clerk.com https://<this Blob
    store>`; `connect-src 'self' <Clerk FAPI> https://clerk-telemetry.com`;
    `font-src 'self'` (next/font); `frame-src` Turnstile; `form-action
    'self'`; `media-src 'self'` (the landing intro video in `/public`, same
    origin only); `object-src 'none'`.
  - Clerk FAPI host is decoded from the publishable key; the Blob host from the
    read-write token's store id (`blobPublicHost`). A malformed value yields
    no origin — never a wildcard.
  - **Report-only by default** until reports show it can be enforced. Violations go to
    `POST /api/security/csp-report` (public; `report-uri` + `report-to`),
    which logs one `[csp-report]` line per report — origin + path only, no
    query, fragment or code sample; 16 KB / 10 reports cap; always 204; stores
    nothing. **To enforce:** set `CSP_ENFORCE=true` in the deployment after
    reviewing signed-in staging reports; the middleware switches the request
    and response header together. Unset the variable to roll back.
- **Middleware skips static files** by extension (html, css, js, images,
  fonts, office files, `mp4`/`webm`): without the video extensions the public
  intro video was redirected to sign-in like a protected page.
- **Every page is now rendered per request** (`<ClerkProvider dynamic>`): a
  nonce is per request, so nothing can be served prerendered. That was
  already true of every signed-in page; it now includes the landing page and
  the sign-in/sign-up shells.
- **next/image** `remotePatterns` = this store's host, `/company-logos/**` only
  (`imageRemotePatterns`) — the one remote image the optimizer serves
  (profile photos render unoptimized). Previously any
  `*.public.blob.vercel-storage.com` store. No token → no remote images.
- A new third party (analytics, CDN, a Clerk custom domain, a font service)
  must be added to `contentSecurityPolicy`, or it is reported now and blocked
  once enforced. Not set, deliberately: `Cross-Origin-Opener-Policy` (can
  break OAuth popups).

## Authorization is a property of the function, not of the page

- **A function that reads the database carries its own authorization.** Being
  rendered beside a guarded page is not a guard: a server action is callable
  directly, and a query a client component can reach is a server action
  whether or not it says so. Every exported action and every query a client
  component imports asks `lib/auth` for the caller before it reads anything,
  and the department, the student and the drive scope all come from that
  answer rather than from the request.
- **A refusal says no more than a permitted answer would.** Not found and not
  yours read the same wherever an id can be guessed — applications, drives,
  placements, students — so no path can be used to discover which ids exist in
  another department.
- **A refusal is recognised by its type.** `AuthenticationError` and
  `AuthorizationError` are what an action catches; nothing tests the words in
  an error message, because a message that is reworded then silently turns a
  refusal into an unexplained failure.
- **Query filters are typed.** Every `where` is a `Prisma.<Model>WhereInput`,
  never `any`, and the clause that carries the department scope is written so
  no optional filter can overwrite it. An untyped filter is how a misspelled
  key becomes a clause Postgres ignores — and a scoped query becomes an
  unscoped one — without anything failing.
- **The middleware is a redirect, not a gate.** It reads Clerk metadata for
  speed and sends the wrong role home; it is never the thing that decides.
  Disabling a department admin does not change their Clerk metadata, so the
  only reason a disabled admin gets nothing is that every department-scoped
  path goes through `requireDepartmentAdmin`.

## Department admins are invited, not created

CampusHire issues no credential. A Super Admin invites an email address; the
invitation goes out through Clerk, which owns the sign-up and the password.
No password is generated, emailed or stored, and there is no second identity
system — the previous flow, which created a Clerk account with a placeholder
password and told the admin to use "forgot password", is gone.

- **The invitation is a record.** `AdminInvitation` holds who was invited, by
  whom, to which department, when, how often it was resent, and what became of
  it (INVITED → ACCEPTED or REVOKED). Resending revokes the old Clerk
  invitation first, so only one link is ever live, and a partial unique index
  allows one INVITED row per address.
- **Acceptance is trusted on the invitation, not the email.** The role and
  department travel in the Clerk invitation's public metadata; on sign-up
  (`applyAdminInvitation`, called by the webhook and by `getOrCreateUser`,
  whichever arrives first) they are matched against an open invitation *for
  that address and that department*. Metadata alone promotes nobody. A
  sign-up that skips the ticket (Google OAuth) carries no metadata; for a
  *verified* address the open invitation stored for that exact address is
  then authority on its own (verified inbox ownership is what the invitation
  email proves), and an existing STUDENT with no Student record and an open
  invitation is promoted on their next visit
  (`applyPendingInvitationToStudent`, from `resolveCurrentAccount`). An
  unverified address never takes either path. The
  status change is a compare-and-set, so both callers can run and only one
  applies.
- **Conflicts are named, never overwritten.** Every way an address can already
  be known — a waiting invitation, an active or disabled admin, a Super Admin,
  a student, any existing user, a Clerk account CampusHire has never seen —
  has one answer in `invitation-conflicts.ts`, and each says which action
  would be right instead (resend, reactivate, or assign the existing account).
- **Disabling replaces deletion.** `DepartmentAdmin.status` is the
  authorization. Disabling keeps the row, the drives they published, the
  applications they moved and every audit entry naming them; what stops is
  access. `getActiveDepartmentAdmin` and `requireDepartmentAdmin` are the two
  places that answer "does this person run a department", so a disabled admin
  is refused everywhere at once — and they stop being a recipient of that
  department's notifications too. Reactivation restores the role if it was
  changed while they were out. Moving an admin to another department leaves
  what they did in the old one exactly where it is.
- **The link (Phase 6, Item 23).** Clerk's invitation is the secure
  set-password link: Clerk emails it (`notify: true`), the ticket is
  single-use and Clerk-generated, and it lapses after `INVITATION_TTL_DAYS`
  (7, `expiresInDays`; a resend restarts it). It opens `/accept-invitation`
  (public), which explains the invitation and hosts Clerk's sign-up, where the
  invitee chooses their own password; the link falls back to the request's own
  origin when `NEXT_PUBLIC_APP_URL` is unset. `applyAdminInvitation` refuses a
  lapsed invitation (`invitation-policy.ts`) even if a ticket got through, and
  the INVITED → ACCEPTED compare-and-set makes a used invitation unusable. The
  Admins page shows each link's expiry.
- **Revoking access (Phase 6, Item 22).** Disabling ends every live Clerk
  session at once (`end-sessions.ts`: `getSessionList` + `revokeSession`),
  after the DB change commits. Enforcement never depends on that call: every
  page, action and API re-reads the admin's status per request. A revoked
  admin who signs in again is sent from the admin area (and `/notifications`)
  to `/access-revoked` (`redirectIfAccessRevoked`), which says access was
  revoked and how to appeal (`SUPPORT_CONTACT_EMAIL`, else the placement
  office) and shows nothing else — no reason, actor or department. The
  logo-upload API now checks the admin is active, not just the role.
- **Audited:** invited, resent, revoked, accepted, disabled, reactivated,
  department changed.

## Settings are only what the app honours

A stored setting nothing reads is worse than no setting: it tells an
administrator something is in force when it is not. Every field in
`InstitutionSettings` and `DepartmentSettings` names its reader.

- **Institution (Super Admin):** the institution's name; the placement season,
  which — when `enforceSeasonWindow` is on — refuses a drive *date* outside it
  as the drive is created (never retroactively, so drives and applications
  that exist are untouched); the default CGPA and backlog bar and the default
  recruitment stages, which prefill a new drive and are judged by the same
  validators a real drive's are. One row, enforced by a CHECK.
- **Department (its own admins):** venue, reporting time, coordinator, contact
  and instructions, prefilled into a drive that is not yet published, and a
  default batch (`defaultPassoutYear`) prefilled when adding a student. The department comes from the
  session — the action's input has no department field at all — so there is no
  request that writes another department's settings, and defaults never
  override a field the Super Admin locked, never touch a published drive and
  never bypass the lifecycle.
- **Identity and passwords are Clerk's.** Every settings screen says so and
  links there. CampusHire has no password setting of its own.
- Sensitive changes are audited; display preferences are not.

## Notifications and announcements

One `Notification` table serves all three roles; what differs is the event,
the wording and where "open" goes. Nothing about a notification is chosen at
the call site.

- **One writer.** `deliverNotification` (`lib/notifications.ts`) is the only
  code that writes a notification row. A producer names an **event** and hands
  over recipients it resolved from the database; the **event registry**
  (`features/notifications/domain/events.ts`) supplies the category, the
  default priority, the legacy `type` and which roles may receive it.
- **Recipient authorization.** Delivery re-reads its recipients by id *and*
  role, so a student event can never land in an admin's centre, and an id that
  is not a user of that role is dropped. An event delivered to a role it is not
  defined for throws — that is a producer bug, not a runtime condition.
- **Idempotency is in the database.** Every row carries a `dedupeKey`, unique
  per `(userId, dedupeKey)`. A repeated publish, a retried action, a refreshed
  page or a re-run fan-out writes nothing the second time. A daily digest
  (`collapse`) refreshes its one row instead of adding another.
- **Fan-outs are recorded.** An event that notifies many people runs through
  `runNotificationDispatch`, which keys the fan-out in `NotificationDispatch`
  (claim by compare-and-set on status and `updatedAt`), records PENDING →
  SENT/FAILED with the error and the attempt count, audits it, and alerts the
  Super Admins when it fails. That row is also the delivery record and the
  retry handle: `retryNotificationDispatch` re-resolves everything from the
  stored ids, and the per-recipient keys mean a retry only fills gaps.
  In-app notification is the only channel — SENT means rows were written;
  nothing is emailed, and no screen claims otherwise.
- **Preferences.** `NotificationPreference.mutedEvents` silences only events
  the registry marks optional for that role. Outcomes, cancellations, access
  decisions, stage-change reviews and system alerts are never optional, and an
  URGENT announcement is delivered regardless.
- **Links.** `actionUrl` is built server-side for the recipient's role and must
  be an in-app path — checked in code and by a CHECK constraint, so a
  notification can never carry an off-site link.
- **Expiry.** A notification can expire (a drive whose deadline passed, an
  archived announcement). Expired rows are excluded from the list, the counts
  and "mark all read".
- **Time-based events.** CampusHire has no scheduler, so a closing deadline, a
  scheduled announcement and a new admin's first sign-in are materialised on
  the next visit (`materializeDueNotifications`, called by the bell and the
  notification centre). Every write is keyed, so however many people load a
  page, each notification happens once. A cron could call the same functions.

### Drive notifications follow the workflow, not the drive

Creating a master drive, or assigning it, notifies **no student** — only the
departments' admins, who have work to do. A student hears about a drive when
their department publishes it, and only if
`resolveDriveAudience` — which runs the same evaluator as the drive list, the
drive page and `applyToDrive`, against that department's resolved drive —
finds them eligible. So the notification audience and the listing can never
disagree: department scope, batch rules, placement exclusion, approval and
opt-out are all decided by the one evaluator, and a caller can narrow the
departments but never widen them.

### An announcement is a record, not a notification

`Announcement` is a first-class entity (title, content, author, department,
audience, batches, priority, publishAt, expiresAt, status, attachment).
Publishing it *generates* notifications that point at it; they never carry the
announcement's truth, and editing it does not rewrite what was delivered.

- **Targeting** lives in `announcement-audience.ts` as a pure predicate and the
  equivalent Prisma filter, kept in step by tests — so a notification is never
  sent to someone who cannot open the announcement.
- **Scope is from the session.** A department admin writes for their own
  department's students; the departmentId and audience in the request are
  ignored. Institution-wide announcements, other departments, admin audiences
  and the URGENT priority belong to the Super Admin alone.
- **A draft notifies nobody.** Publishing is a separate act; a future
  `publishAt` schedules it, and the release happens on the next visit.
  Archiving keeps the record and expires the notifications pointing at it.

## Money is NUMERIC, and NUMERIC is not a number

`Drive.packageOffered` is `NUMERIC(10,2)`, not `Float`. Binary floating point
cannot represent most decimal fractions exactly, which shows up as drift under
`SUM` and as equality comparisons that should match and do not.

Prisma surfaces that column as a `Decimal`, and this has a consequence worth
knowing before reading it: decimal.js defines `toJSON`, and React's Flight
serializer calls `toJSON` before it inspects a value, so the field arrives in a
**client** component as a plain `string` while TypeScript still calls it
`Decimal` on both sides. The compiler cannot see the difference, and neither
can a template literal — which is why every display path goes through
`formatPackage` (`features/drives/utils/format-package.ts`), which accepts all
three runtime shapes.

The rule: **never do arithmetic on a money column outside the database.**
Format it for display, and let Postgres do the sums. A new money column gets
`@db.Decimal(10, 2)`, a zod `.refine` rejecting more than 2 decimal places at
the write boundary, and a formatter — not a `Float`.

## Index Policy

Postgres serves a lookup on a column from any btree index whose *leftmost*
column it is. An `@@index([x])` sitting alongside `x @unique`, or alongside an
`@@index([x, y])`, is therefore a second copy of the same btree that no query
can ever prefer — and that every insert and update still has to maintain.
Thirteen such duplicates were removed (68 indexes down to 55; `Student`'s
index storage 264 kB down to 176 kB). Before adding an index, check the column
is not already the leftmost of an existing one.

The more important point, measured rather than assumed: **the database is not
this app's bottleneck.** Against 500 students and ~1,500 applications, every
hot query plans and executes in well under a millisecond — the admin roster
page in 0.13 ms, the derived-placement count in 0.23 ms, the notifications
page in 0.05 ms, each on an index scan. A single network round trip to the
database is 221 ms. That is roughly a thousand to one, so schema-level work
(more indexes, denormalising for speed) cannot move the number that matters.
What moves it is issuing fewer queries per request, and putting the app server
in the same region as the database.

## Navigation and Perceived Speed

Every dashboard route is `force-dynamic`, and Next prefetches a dynamic route
only **as far as its nearest `loading.tsx`**. A segment without one has nothing
to prefetch, so the click blocks on the full server render before anything
paints. Each data-backed segment therefore has a `loading.tsx`, built from the
shared shapes in `components/shared/skeletons.tsx`. A new data-backed route
should get one too, and its skeleton should echo the real layout's blocks — a
skeleton that does not match causes a visible jump when the data arrives.

Sidebar links are left at Next's **default** prefetch, deliberately. The
default prefetches the shell only, once the link scrolls into view, and only
in production builds — `next dev` disables prefetching entirely, which is why
local navigation always feels slower than the deployed app. Setting
`prefetch={true}` on the nav would instead run a full server render, with its
queries, for all 23 destinations on every dashboard load. That is a
self-inflicted load test at 500 users, and it is the wrong trade: the shell is
what removes the perceived wait, not the data.

The app server must be deployed in the same region as the database. Latency
between the two multiplies by the query count on every single request; latency
between the user and the app server costs one round trip. Co-locating the two
is worth more than any query-level optimisation in this file.

## Demo mode (local only)

`npm run demo` runs the whole product on fictional data with no Clerk and no
Neon: a private PostgreSQL cluster in `.demo-db/` (port 5433, local
connections, no password, git-ignored), the normal migrations, a seed built
through the app's own domain functions (pipelines via
`ensureActivePipelineFrom`, eligibility via the evaluator, snapshots via
`buildSubmissionSnapshot`), and `next dev` with `DEMO_MODE` and
`NEXT_PUBLIC_DEMO_MODE` set in that process only (no env file is written).

- `isDemoMode()` (`lib/demo-mode.ts`) is true only when `DEMO_MODE=true` **and**
  the build is not production, so a deployed site can never run it.
- The session is an httpOnly cookie holding a seeded account's id. Demo ids
  always start `demo_` and `getSessionIdentityId` ignores any other value, so
  a demo cookie can never name a real Clerk identity. The middleware's demo
  handler reads the role from the id prefix (`demo_student_`,
  `demo_deptadmin_`, `demo_superadmin_`) as its fast gate; every page and
  action still checks the database role exactly as with Clerk.
- `resolveCurrentAccount` never creates an account in demo mode; an unknown id
  is signed out. Clerk keys are optional in `lib/env.ts` only in demo mode.
- Flows that are Clerk's own (sign-up, invitations, account management) show a
  short "demo mode" note instead.
- `/demo-tour` (public; 404 outside demo mode) signs in as a role and opens a
  page. `demoSignIn(email, next)` accepts `next` only as a same-site path in
  that account's own role area (`safeNextPath`, `roleForPath`).
- The seed's extras (notifications) are idempotent on `userId + dedupeKey` and
  run on every `npm run demo`.

## Roadmap previews are sample data, not features

The EDTECH roadmap Parts 2 and 3 exist as **preview screens** under
`features/roadmap/` (owner decision, 2026-11-30: see every feature first,
make it real later).

- All sample data lives in `features/roadmap/data/` and only in memory.
  Previews read nothing from and write nothing to the database, except the
  signed-in user's own name, skills and profile, which some previews show.
- Every preview page is wrapped in `PreviewPage`, whose banner says it is
  sample data and that nothing is saved. A preview must never look like a
  working feature.
- The rules behind the previews are real, pure and tested in
  `features/roadmap/domain/` (skill lifecycle, consent ledger, review
  workflow, schedule clash, skill taxonomy, skill gap, mock assessment, cohort
  statistics, outreach recipients, recruiter search). Making a preview real
  means replacing its sample-data function with a query and a schema; the
  domain rule and the component stay.
- Previews still check the role on the server (`requireStudent` /
  `requireDepartmentAdmin` / `requireSuperAdmin`) like any page.

## The job description reader suggests; it never decides (2026-12-01)

The drive form (Super Admin and department admin, create and edit) opens
with **Fill from a job description**. The admin pastes a JD or picks a PDF
and gets suggestions for company, role, package, skills, minimum CGPA,
active backlogs, batches, branches, selection rounds, requirement notes and
the JD text itself.

- **Rules, not a model.** `features/drives/domain/jd-reader.ts` is a pure
  function over the text with a word list in `jd-vocabulary.ts`: the same JD
  always gives the same suggestions, it needs no keys or network, and every
  rule is unit-tested (`jd-reader.test.ts`). A model-backed reader can replace
  it later behind the same `JdSuggestion` shape.
- **Every suggestion shows the sentence it came from**, and anything no field
  checks (a percentage, a bond, education gaps, backlog history, location)
  goes to Requirements with a notice instead of being forced into a rule.
- **Nothing is saved.** "Use" only fills the form (`apply-jd-suggestion.ts`,
  pure and tested); the admin saves the drive as usual and every schema and
  role rule runs again. A department admin's branch suggestion is information
  only (a department drive reaches its own department).
- **PDFs are read in the browser** (`features/drives/utils/pdf-to-text.ts`,
  `unpdf` loaded only when a file is picked). The file is never uploaded or
  stored; only its text goes to `readJobDescriptionText`, which is limited to
  Super Admins and department admins and to 60,000 characters, and reads
  active departments and approved skills to match against.

## Invariants

1. Role and department scope are re-verified on the server for every mutation and every list query — the client's UI state is never treated as an access-control decision.
2. A department admin can only read or write students, drives, and uploads belonging to their own department. There is no query path that omits the `departmentId` filter for a `DEPT_ADMIN` caller.
3. Drive eligibility filtering happens entirely server-side. No endpoint returns the full unfiltered drive list to a student and relies on the client to hide ineligible ones.
4. Excel bulk import is all-or-nothing **per row**: a valid row is inserted, an invalid one is held back and reported with every problem it has (tagged: Missing Field, Invalid Email, Invalid Phone, Duplicate MIS/PRN/Roll No./Email — within the file or already registered — and so on), and a partial/malformed student record is never written. One bad row does not block the rest of the file. `evaluateImport` (`features/excel-import/validator/validate-rows.ts`, pure) performs the split and `judgeImportFile` runs it for both the preview and the commit, so the list an admin approves is computed by the same code that decides what is written. Every row sharing a duplicated value within the file is held, not just the later ones.
5. Session and identity always come from Clerk. The app does not implement its own password storage, session cookies, or OTP logic. The one exception is the one-time seed script, which creates the Super Admin directly via Clerk's backend API — it does not bypass Clerk. Demo mode is the only other path: a local-only cookie naming a seeded `demo_*` account, refused in production builds (`isDemoMode`), read through the same `lib/session.ts` seam.
6. Large or binary content never gets written into Postgres. Private objects have random keys and metadata in `StoredFile`; business rows hold authenticated route references, not public Blob URLs. Company logos alone use the public store.
7. A drive's open/closed status is never stored — it is always derived from its application window (`applicationStartDate` ≤ now ≤ `applicationDeadline`) via the shared `getDriveStatus()` helper, or `openApplicationWhere` / `openApplicationSql` in a query. No code path is allowed to introduce a stored status field or compute the comparison inline elsewhere, and the next stage date never decides it. A **department's** open-drive count is `departmentOpenDriveCountSql` (`features/drives/utils/department-open-drives.ts`): what that department's students can apply to now — linked, instance PUBLISHED, master not ARCHIVED/CANCELLED, started, and before the department's own deadline (override, else the master's). Never count a department's drives by `Drive.departmentId`; campus drives have none.
8. A `DriveApplication`'s recruitment stage (`currentStageId`, with the legacy `stage` dual-written) and `status` are written by exactly one server action (`updateApplicationStage`), only to a stage of that department drive's active pipeline, with every move recorded in `ApplicationStageEvent`, callable only by a department admin, scoped both to a drive they run and to an applicant from their own department. No student-facing path writes either column. Every other column on the row is immutable after creation — enforced by a database trigger, not only by the absence of a write path — and the student has no mutation at all; an application is final once submitted. Each application has exactly one `DriveApplicationSnapshot`, written in the same transaction, and never updated. The `(studentId, driveId)` unique constraint is what enforces that: re-applying is the only vector a student has, and it is refused both in `applyToDrive` and at the database.
10. No flag stores whether a student is placed. A student is placed while they hold a `StudentPlacement` with `revokedAt IS NULL` — an explicit record (company, role, package, date, who) created when an application is marked SELECTED (same transaction) or recorded by a department admin for an off-campus offer. Every reader resolves it through `features/students/utils/placement-status.ts` (`PLACED_STUDENT_FILTER`, `ACTIVE_PLACEMENTS_SELECT`, `placedStudentSql`); a `placed` boolean column, or testing `status = 'SELECTED'` to mean placed anywhere else, is not allowed. Placement allows only the Super Admin higher-package exception for new drives, and a placement is never edited or deleted — a mistake is corrected by revoking it with a reason.
11. When a student's entry type makes a field meaningless — a diploma student's 12th percentage, a regular student's diploma percentage — that column is `NULL`. No code path substitutes `0` for a record the student does not have.
12. Self-asserted registration details are never written into `Student` before a department admin approves them. They live in `StudentAccessRequest` until then, so an unapproved sign-up can never appear in a department roster, in `totalStudents`, or in the placement-rate denominator. Approving is what creates the `Student` row, and it takes the department from the reviewing admin, not from the applicant.
15. Being promoted to an admin role ends an account's student-ness in the same transaction as the promotion: its `Student` row is retired and any *pending* `StudentAccessRequest` is deleted, so a promoted account leaves the waiting list and gets its new role's access immediately (`retireStudentAccess`). The pending request is deleted rather than given a terminal status — `REJECTED` would permanently block re-registration if the account is later demoted back to `STUDENT`, and `APPROVED` would claim a `Student` row was created when none was. Approval is independently refused for any applicant who is no longer a `STUDENT`, so a stale queue open in another tab cannot put an admin back in the roster. A student record carrying `DriveApplication` history is never silently deleted: it refuses, and the refusal aborts the promotion.
13. `Student.misNumber`, `rollNumber` and `expectedPassoutYear` are required at every write boundary (import, manual add, verification, approval) — for lateral-entry students too since Phase 1 — and nullable in the database only for students created earlier. `applyToDrive` still refuses any application without a roll number. All three are registrar-owned: verification and the profile can fill a blank, never overwrite an existing value.
14. Anything that can be computed is computed, not stored. `getDriveStatus()` derives open/closed from a deadline, `placement-status.ts` derives placement from active placement records, and `academic-year.ts` derives a student's year level from their expected passout year and the academic cycle (a drop count is likewise the drops not undone). A stored equivalent has to be set correctly at every write site, and the first caller that forgets produces a silently wrong value — which is exactly how `placementStatus` came to read zero everywhere. A notification's category and priority *are* stored, but no caller chooses them: one writer sets them from the event registry, which is the same "one place decides" guarantee by another route.
22. Authorization belongs to the function: an exported action or a query a client component can reach checks the caller itself, typed `where` clauses keep the scope from being lost to a typo, refusals are recognised by error type, and not-found and not-yours read alike.
21. An export is a dataset name the server resolves, never a query the client shapes: the actor, the drive, the department and the columns are all decided server-side, an allowlist bounds every column, and every export is audited. Action-required items are computed from current state and never stored.
19. Department admin authorization is a live `DepartmentAdmin` row with status ACTIVE in an active department, asked through `requireDepartmentAdmin` or `getActiveDepartmentAdmin` and nowhere else. Disabling an admin takes access away and keeps everything they did. Admins are invited through Clerk — CampusHire never creates, emails or stores a password — and an invitation is accepted only when one was actually issued for that address and department.
20. A setting exists only if something reads it, and it applies to what happens next: enforcing a placement season refuses new next stage dates, it never re-judges drives or applications that already exist. A department's settings are written for the department in the caller's session; the action takes no department from the request.
18. A notification is written by exactly one function, for a recipient whose role the event is defined for, under a dedupe key that makes the same event a no-op the second time. Students are told about a drive only where it is published and only if the shared evaluator finds them eligible; a department admin's announcement reaches their own department's students and nobody else, with the scope taken from their session. An announcement is the record and its notifications only point at it.
17. Eligibility is decided in one place (the evaluator). Screens that list students for a drive show what `getDriveStudents` returns and never re-derive it. An application moves only through `moveApplication`, and a placement is confirmed by a person before it is created; a bulk move never selects.
16. A department admin may override a master content field only if the Super Admin opened it (`Drive.departmentEditableFields`), checked in `saveDriveDepartmentConfig` against the stored list — never against what the form shows. A department drive is published only when `departmentDriveReadiness` says it is ready, computed on the server from the stored configuration. A drive is never deleted to stop it: it is CANCELLED, with who, when and why recorded, and its applications and snapshots are kept.
9. A roster file is consumed once; after a successful commit its metadata is revoked and Blob deletion is attempted. Failed deletion stays queued for the scheduled retry. Abandoned previews expire after one hour.
10. A record with a free-text "display" field and a numeric field behind it (e.g. `packageDisplay`/`packageOffered`) has exactly one of them as the field an admin types — the other is derived server-side (`parsePackageFromDisplay`), never a second independent input. Before adding a second such pair anywhere, check every reader of the existing one first: if only the display field is ever read, the numeric field is not "the other option," it is dead weight waiting to disagree with it.
11. Announcement content supports a small, whitelisted rich-text syntax (`**bold**`, `- `/`* ` bullets, `[text](url)` links), rendered by `render-rich-text.tsx` as React elements it builds itself — never `dangerouslySetInnerHTML`. A link is only ever created for an `http(s)://` URL; anything else renders as the literal text. Do not extend this to accept raw HTML or a client-side markdown library that injects innerHTML — the safety property here is that nothing typed into an announcement can become a live tag or script, and that must survive any future extension of the syntax.
12. `Announcement.editedAt` is set only by an edit to an *existing* row, never by create, publish or archive — those also change Prisma's own `updatedAt`, which is why `updatedAt` cannot be shown to users as "edited" and a separate column exists. The same shape (an explicit, narrowly-set timestamp instead of reusing `updatedAt`) is the right pattern anywhere "when did a person last change the content" needs to mean something narrower than "when did any field last change."
13. There is one "Placement Rate": placed ÷ the *eligible pool*, defined once as `eligiblePoolSql` (registered, and either opted in or already placed) and computed with `percentOfPool`, both in `placement-status.ts`. The department Overview (`getAdminDashboardStats`), department Insights (`getDepartmentInsights`), and the Super Admin's matrix and system stats (`getDepartmentMatrix`, `getSystemStats`) all use it; `placement-rate.test.ts` feeds the same counts to all four and requires one answer. The numerator is "placed AND in the pool" — an off-campus placement can be recorded for an unregistered student, and the rate must never exceed 100%. Participation Rate is applied ÷ the same pool. Never compute a rate inline against `totalStudents` or `registeredStudents` (that is how three definitions drifted apart before Phase 10). The three-category placement-status vocabulary a Super Admin or department admin filters by (Placed / Not placed / Not yet eligible) lives once, as named Prisma filters in `placement-status.ts` (`NOT_PLACED_STUDENT_FILTER`, `NOT_YET_ELIGIBLE_STUDENT_FILTER`) — a screen that needs this grouping imports the filter, it does not re-derive `isPending`/`optedIn`/placement logic inline.
14. Filtering students by placement status uses `PLACEMENT_STATE_FILTERS` (one Prisma filter per `PlacementState`, in `placement-status.ts`), which mirrors `resolvePlacementState`'s precedence — pending, then placed, then opted out, else eligible — so every student matches exactly one filter, the one their badge shows. Never filter "placed" with bare `PLACED_STUDENT_FILTER` or "opted out" with bare `optedIn: false` on a roster: the first catches a placement recorded before registration, the second a student placed and then opted out. `tests/integration/student-directory.integration.test.ts` checks the partition against real rows.
15. A dialog or panel built for the department admin who owns the record (recording a placement, dropping a student) is reused for the Super Admin's read-only oversight via an explicit `readOnly`/`canManage` prop that hides the mutating controls — never a second component. The underlying read query widens from `requireDepartmentAdmin` to `requireAnyRole(["DEPT_ADMIN", "SUPER_ADMIN"])` (department admin keeps its own "not found and not yours read the same" check; the Super Admin skips it), while every mutating action keeps its original, narrower authorization untouched. See `StudentDetailsDialog`'s `readOnly` prop and the Super Admin's institution-wide directory (Phase 9, Item 21).

## Placed-student package upgrade policy (2026-09-30)

Owner-approved implementation plan replaces unconditional placed exclusion for new drive qualification. A placed student remains placed in reporting but, when enabled by Super Admin, can qualify only for a drive with confirmed annual INR CTC strictly greater than the highest confirmed active offer multiplied by X. Any unknown active offer blocks the exception. X is live (1–10, two decimal places); arithmetic is exact PostgreSQL NUMERIC. Existing application admission is grandfathered for the package gate at selection, while current academic and pipeline guards remain. Department admins confirm placement amounts only in their department; Super Admin confirms drive amounts and edits policy. Confirmations are append-only. Bans remain a separate application gate after shared qualification; upgrade qualification can consume ban slots. Policy changes persist bounded retryable discovery jobs. Migration activation begins disabled and requires explicit package confirmation. No report placement filters change.
