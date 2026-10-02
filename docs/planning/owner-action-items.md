# CampusHire — Things to do outside the code

Everything here is something only you (the project owner) can do: settings
in Clerk, Vercel or Neon, data to load, checks with a real account, or a
decision. Phase 4 code is prepared locally; these are what
make it work for real people.

Tick an item by changing `[ ]` to `[x]`. When a new phase adds one, it is
added here.

_Last updated: 2026-10-02 (deep navy background check for admin roles; landing page reviews; security closeout pending deployment)._

---

## 1. Must do before real users use it

- [ ] **At deployment, configure private files and run the signed-in browser pass.** The owner confirmed no app is deployed yet. The isolated Neon branch passed 51 database integration tests, the real Neon/private Blob route test passed, and the real Blob test passed using explicit one-off authorization for a temporary object in the public store. All test objects were cleaned up. When deploying, set `BLOB_PRIVATE_READ_WRITE_TOKEN` to the private store token, keep the separate public logo token under `BLOB_READ_WRITE_TOKEN`, and set a 32+ character `CRON_SECRET`. Then check real student/admin sessions and the old public URL. Do not place tokens in chat.
- [x] **Complete the approved SEC-003/SEC-007 shared-database rollout.** The owner confirmed the Neon backup branch. On 2026-09-29 all three pending migrations applied; the referenced profile photo moved to private storage and five orphan public objects were deleted after local archival. The post-run inventory found zero legacy references and zero abandoned objects under former private prefixes. All six exact old public URLs returned 404 after CDN propagation; the new private Blob returned 403 without authorization and 200 through the SDK. The public logo remained available (200).
- [ ] **Inventory abandoned public company logos periodically.** A logo uploaded but never saved to a drive has no database record and cannot be safely auto-deleted by the private-file sweep. Replacement of a saved logo deletes the old object when no drive still uses it. Review old unreferenced objects under `company-logos/` in the public Blob store before deleting them.
- [ ] **Apply the user-deactivation migration to production**
  (`20261005000000_user_deactivation`, Security Unit 02). Run
  `npx prisma migrate deploy`. Additive: three empty `User` columns, an index,
  and `Student.userId` changes from ON DELETE CASCADE to RESTRICT (no row
  changes). **Until it runs, every page fails with "column … does not exist"**
  once this code is pulled (the app reads `User.disabledAt`) — including
  `npm run dev`. Applied and tested on the Neon test branch.

- [ ] **Apply the identity-integrity migration to production — after the
  user-deactivation one** (`20261006000000_identity_integrity`, Security
  Unit 04). First run this read-only check against production; it must
  return **no rows**:
  `SELECT LOWER(email), COUNT(*) FROM "User" GROUP BY LOWER(email) HAVING COUNT(*) > 1;`
  (If it returns rows, two accounts share an address in different case —
  send them over; do not run the migration.) Then `npx prisma migrate deploy`.
  It adds a case-insensitive unique index on emails, a "Clerk id not blank"
  check, and changes three foreign keys from CASCADE to RESTRICT (no row
  changes). Applied and tested on the Neon test branch. **Unlocks:** the
  database itself refusing a second account for the same email in another
  case, and refusing any delete that would erase applications, placements or
  admin history.

- [ ] **Deploy Security Unit 04 soon — the Clerk webhook is broken in
  production today.** The installed `svix` 2.x no longer returns the event
  from `verify()`, so every signed Clerk webhook has been crashing (500)
  after passing verification. Sign-ups still work (accounts are created on
  first page load), but **a user deleted in Clerk is not deactivated in
  CampusHire** until this is deployed. After deploying, open Clerk →
  Webhooks → your endpoint → recent attempts, and "Resend" any failed
  `user.deleted` deliveries (they are safe to resend).

- [ ] **Check Clerk production settings (SEC-002 follow-up)** — see the
  Security Unit 02 report: email verification required at sign-up, OAuth
  providers returning only verified emails, whether users may delete their own
  account, session lifetime / inactivity timeout, and allowed redirect origins.

- [ ] **Confirm the security headers on the live domain (Security Unit 03,
  SEC-006)** — after deploying, run `curl -sI https://<your-domain>/` and
  check for `Strict-Transport-Security`, `X-Frame-Options: DENY` and
  `Content-Security-Policy: frame-ancestors 'none'…`,
  `Content-Security-Policy-Report-Only` containing `'nonce-`, with no
  `X-Powered-By`. No setting to change; this confirms Vercel did not strip or
  override them. HSTS: the app sends `max-age=63072000` only; on
  `*.vercel.app` Vercel adds `includeSubDomains; preload` itself. On a custom
  college domain, add `includeSubDomains`/`preload` only if every subdomain of
  it is HTTPS — that is the domain owner's call. **Unlocks:** clickjacking
  protection and HTTPS pinning in production.

- [ ] **Signed-in CSP pass, then decide on enforcing it (SEC-006 follow-up,
  Security Unit 05)** — the content policy is now nonce-based (no inline
  scripts allowed) and still report-only. Public pages and Clerk sign-in /
  sign-up show zero violations. What remains: signed-in pages. Either sign in
  in the Browser pane when asked, or on staging sign in once as a student, a
  department admin and the Super Admin and use the main flows (profile photo
  upload, drive pages, applying, exports, announcements, notifications).
  Then check the Vercel logs for lines starting `[csp-report]` (they come from
  real browsers automatically) and send them over. With none from real use,
  the policy can be switched to enforced. **Unlocks:** CSP blocking injected
  scripts — a second layer behind SEC-001.

- [ ] **Run a security-header scanner against staging (SEC-006)** — e.g.
  https://securityheaders.com or Mozilla Observatory on the staging URL (the
  scanners fetch the page from their own servers; nothing is sent from the
  code). Expected: CSP present (report-only for now), X-Frame-Options DENY,
  nosniff, Referrer-Policy, Permissions-Policy, HSTS. Or send the staging URL
  and it can be checked here with a plain header request.

- [x] **Apply the academic-record migration to production** — done
  2026-09-26; confirmed live (`currentCGPA` nullable, `tenthCgpa` /
  `twelfthCgpa` / `diplomaCgpa` present, `prisma migrate status` up to
  date, 22 migrations). (`20261004000000_academic_score_rules`)
  Additive: `StudentAcademic.currentCGPA` may be empty (no row changes) and
  three new empty columns `tenthCgpa`, `twelfthCgpa`, `diplomaCgpa`.
  **Unlocks:** the fixed academic profile — no CGPA asked of semester-1 /
  lateral semester-3 students, "% or CGPA" for 10th/12th/diploma. **Until
  it runs, any page that loads a student's academic record fails with
  "column … does not exist"** (profile, drives, applying, admin student
  views) — the same as the `editedAt` error before the Phase 8 migration.
  That includes `npm run dev`, which uses the production database. Run it
  before (or together with) pulling this code. Already applied and tested
  on the Neon test branch.
  **After it runs:** students whose saved semester is from last year see a
  red "please update" note on their academic tab, and profile completion
  counts the semester as missing until they pick this year's.

- [x] **Apply the Item 13 migration to production** — done; confirmed live
  (`Drive.coordinatorEmail`, `seatingAllocation`, `specialInstructions`;
  `prisma migrate status` up to date, 21 migrations).

- [x] **Apply the Phase 7 migration** — done; confirmed live on production
  (`Skill` table, `StudentSkill.skillId`, `SKILL_PENDING_REVIEW` all present).

- [x] **Apply the Phase 8 migration** — done; confirmed live on production
  (`Announcement.editedAt` exists, `prisma migrate status` reports up to
  date). Along the way, fixed `prisma migrate deploy` timing out on
  `pg_advisory_lock` — it was using the pooled `DATABASE_URL`, which
  PgBouncer's transaction-mode pooling can't hold a session lock on.
  `prisma/schema.prisma` now points migrations at `DATABASE_URL_UNPOOLED`
  (already in your `.env`) via `directUrl`; the app's own queries are
  untouched and still use the pooled connection.

- [x] **Run the production build once and fix anything it reports.** Done
  in Phase 10 — `next build` passes. (Build with `NODE_ENV` unset; a shell
  that sets it to `development` breaks the build.)
  `npx next build` from the repo folder, or let the test deployment build the
  `test` branch and read its build log.
  *Helps with:* everything since Phase 4 — the code passes type checks,
  lint and 1360 tests, but no full build has been run since Phase 3.

- [ ] **Import students with MIS, PRN and BATCH filled in** (Students → Bulk
  Import, per department).
  *Helps with:* almost everything students see. With no batch a student has
  no year level, cannot be dropped, and sees **no drives** (Phases 1, 2, 5).
  Today's 3 students have no batch.

- [ ] **Ask final-year students to upload marks for semesters 1–6**
  (3–6 for lateral entry) in their profile — e.g. with an Announcement.
  *Helps with:* drive visibility. A final-year student without those marks
  sees no final-year drives (Phase 5, Item 8). You decided admins remind
  students; there is no automatic reminder.

- [ ] **Set these environment variables on every deployment** (Vercel →
  Project → Settings → Environment Variables), then redeploy:

  | Variable | Value | Helps with |
  |---|---|---|
  | `NEXT_PUBLIC_APP_URL` | the site's address, e.g. `https://campushire.vercel.app` | Admin invitation links open your site's "set your password" page (Phase 6, Item 23). Without it the link uses the address the Super Admin was on. |
  | `SUPPORT_CONTACT_EMAIL` | e.g. `placement@your-college.edu` | The appeal contact on the **Access Revoked** page a removed admin sees (Phase 6, Item 22). Without it the page says "contact the placement office". |
  | `CLERK_WEBHOOK_SECRET` | Clerk → Webhooks → Add Endpoint `https://<your-domain>/api/webhooks/clerk`, events `user.created`, `user.updated`, `user.deleted` → copy the Signing Secret (`whsec_…`). Then use the endpoint's Testing tab: expect 200. | Clerk tells the app about new sign-ups straight away. Optional (the app also catches up on the person's first visit) but recommended. Only works from 2026-09-25: before that the middleware redirected Clerk's calls to /sign-in. |

- [ ] **Apply the stage-promotions migration — after the two above**
  (`20261008000000_stage_promotions`, "Promote to next stage" with details,
  2026-09-29). `npx prisma migrate deploy` applies every pending migration in
  order; `prisma migrate status` on 2026-09-29 showed `identity_integrity`,
  `stored_files` and this one pending — do the identity-integrity check above
  first. Additive only: a new `StagePromotion` table, a nullable
  `ApplicationStageEvent.promotionId`, a new `StoredFileKind` value
  `STAGE_ATTACHMENT`, plus an immutability trigger and CHECKs. No row
  changes. **Until it runs:** the student *My Applications* page, an
  admin's stage *History* panel and *Promote students* fail with
  "column/table does not exist"; ordinary stage moves keep working. Not
  rehearsed on a Neon branch (the Neon connector was not signed in) — the
  SQL was generated from the schema diff and reviewed by hand.

- [ ] **Apply the pre-placement-talk migration — with or before deploying
  this code** (`20261009000000_pre_drive_session`, Drive Day Logistics
  "Before the drive", 2026-09-29). `npx prisma migrate deploy` applies it
  after the ones above. Additive only: enum `PreDriveSessionMode` and
  nullable `pptMode`, `pptVenue`, `pptAt` on `Drive` and
  `DriveDepartmentConfig`; no row changes. **Until it runs:** every drive
  page (student and admin) fails with "column does not exist", because
  drive queries read the new columns. Not rehearsed on a Neon branch.

## 2. Clerk (dashboard.clerk.com)

- [ ] **Reword the invitation email** — Customization → Emails →
  **Invitation**. Say something like: "Click the button below to set your
  password and activate your CampusHire department admin account. The link
  works once and expires in 7 days."
  *Helps with:* Item 23 ("the email has no login details"). The link *is*
  the set-password step; the default wording just does not say so. The code
  cannot change this email — it is Clerk's template.

- [ ] **Production instance: allow your domain as a redirect URL**
  (Configure → Paths / Domains, or Allowed redirect origins).
  *Helps with:* invitation links landing on `/accept-invitation` on your
  site (Phase 6).

- [ ] **Keep "Password" enabled for sign-up** (User & Authentication →
  Email, Phone, Username → Password). It is on in the development instance
  today; check the production one.
  *Helps with:* invited admins setting a password (Item 23).

- [ ] **If you create a production Clerk instance, copy the settings over**
  (password on, email verification, Google if wanted) and put its keys in the
  deployment's variables.

## 3. Check once with real accounts

- [ ] **Check the deep navy background on Department Admin and Super Admin pages** (signed-in redesign, option D, 2026-10-02). All 11 Student pages passed the readability check. Sign in as a Department Admin and as a Super Admin in the browser pane and ask Claude to run the same check; any text sitting straight on the navy in a layout the CSS doesn't cover yet would show dark on navy. Also open one student drive detail / Apply page once a student has an eligible drive.

- [x] **Give your Google sign-in back its Super Admin account.** _Done 2026-09-29 with the relink script at the owner's request (audited)._ Signing in
  with Google as `hiteshdev2610@gmail.com` lands on *This sign-in can't be
  used yet*: that Clerk identity (`user_3JSh1YWLmlBm7GZaiStZzGsdfmo`) is not
  the one your Super Admin account is bound to, and the app never re-binds an
  account to a new sign-in by itself (SEC-002). Either sign in the way the
  account was first created, or run the audited relink yourself — dry run
  first, then add `--confirm`:
  `npx tsx scripts/relink-clerk-identity.ts hiteshdev2610@gmail.com hiteshdev2610@gmail.com user_3JSh1YWLmlBm7GZaiStZzGsdfmo`
  It refuses if the old identity still exists at Clerk (then use the original
  sign-in method). *Unlocks:* Super Admin access, and "Go to dashboard" on the
  landing page taking you to the Super Admin dashboard.

- [ ] **(Optional) Department-admin screens for the landing page.** All 12
  landing screenshots are real and in place (student side + Super Admin
  side). Department-only pages — department dashboard, Excel import, the
  7-step drive configuration — aren't pictured because no department admin
  session was available. To add them, sign in as a department admin and ask
  for a capture (`docs/design/landing-page.md` §5).

- [ ] **Test student data created for the landing screenshots.** The student
  `campushire2026@gmail.com` now has a filled profile (shown as "Aditi
  Sharma") and **one final application to the Google · SDE drive** (applications
  cannot be withdrawn). Remove or keep as you see fit before real use.

- [ ] **Run promotion rounds end to end** (after the migration). As a
  department admin, on a published drive's *Applications* tab: *Promote
  students* → the card opens at the stage where applicants are → tick some →
  add a date/time, venue, link, message and a PDF → *Review round* → confirm.
  Check: the ticked moved to the next stage, the unticked read "Not selected",
  and the next round's list shows only the ticked. At the Offer stage the card
  says *Final selection*, asks for the acknowledgement, places the ticked and
  marks everyone else still in progress not selected. As a promoted student:
  the notification says when/where, *My Applications* shows the details, the
  PDF opens. As a student who was **not** promoted: the PDF link is refused.


- [ ] **Walk through the redesigned drive pages as a department admin**
  (Admin Drive Management redesign, 2026-09-29). Signed in as a department
  admin: open Placement Management, click each KPI card and tab, search,
  use More filters, page through; open a Super Admin drive with
  *Continue Setup*, save a draft, *Save Draft & Exit*, confirm *Back to
  Drives* returns to the same filtered list and the row says "Last saved";
  publish a ready drive from *Review & Publish*; close and archive one from
  the ⋯ menu. Not yet checked with a real session.


These cannot be tested in code — they need a real inbox and browser.

- [ ] **Invitation, end to end** (Phase 6): as Super Admin, invite an email
  you can read → open the email → set a password → you land signed in as that
  department's admin → the Admins page shows them active.
- [ ] **Removing an admin** (Phase 6): stay signed in as that admin in one
  browser; remove them as Super Admin in another → the first browser is
  signed out within about a minute → signing in again shows **Access
  revoked**.
- [ ] **Posting drives** (Phase 4): post a drive as Super Admin (All
  departments, and one department) and as a department admin; confirm the
  Super Admin's drive reaches each department to configure, and the dates
  save as the days you picked.
- [ ] **Skill review** (Phase 7, Item 3 — moved to the admin panel after):
  as a student, type a skill name that doesn't exist yet — it should appear
  on your profile tagged "pending" right away, and your department's admin
  should get a notification. As a department admin, open **Skill Review**
  (now on the admin dashboard, not Super Admin's), approve it — it should
  now suggest itself to other students typing the same name. Try rejecting
  one on a second student's profile too, and confirm it disappears from
  their skills list.
- [ ] **Off-campus placement, one Package field** (Phase 8, Items 14/15): on
  a student's profile, record an off-campus placement with just "6 LPA" in
  the one Package box — confirm it shows correctly everywhere it did before
  (student roster, drive placements tab, Super Admin's placements page/CSV).
- [ ] **Batch filter, multi-select** (Phase 8, Item 17): on the admin
  Students page, select 4th Year and Graduated together and confirm both
  show at once; confirm "All" clears back to everyone.
- [ ] **Announcements** (Phase 8, Item 19): write one with **bold**, a
  bullet list and a `[link](https://...)` using the new toolbar buttons —
  confirm it renders correctly (not as raw `**`/`[]()` text) on the
  student/admin feed. Edit a published one and confirm "edited" appears.
  As Super Admin, try the new department filter and the newest/oldest sort
  on the manager list.
- [ ] **Student sees a drive** (Phase 5): as a final-year student with a
  batch and semesters 1–6 uploaded, the drive appears on Drives and a "New
  Drive Available" notification arrives once; saving the profile again does
  not send another.
- [ ] **Drop and undo** (Phase 2): on the admin Students page, Drop a
  final-year student → they move to the next batch and stop seeing
  final-year drives → Undo within 48 hours brings them back.
- [ ] **Department Insights** (Phase 9, Item 20): on the admin dashboard's
  Reports tab, check the Eligible/Applied/Placed numbers against what you'd
  count by hand for one department, then try the Batch and Semester filters
  and confirm every number on the page moves together.
- [ ] **All Students filters** (Phase 9, Item 21): on the Super Admin's
  Institution Student Directory, combine Department + Batch + "Not Placed"
  and confirm only matching students show; add **Has backlogs** and confirm
  it narrows further; click a row to open the read-only detail view; export
  the CSV and check it matches what's on screen.
- [ ] **Placement Rate matches everywhere** (Phase 10): for one department,
  the rate on the admin Overview card, the admin Reports tab, the Super
  Admin home table and Global Reports should be the same number.
- [ ] **Drive Day Logistics** (Item 13): post a department drive with the
  instructions box and seating filled in, then open it as an eligible
  student — they should see venue, time, seating, contact (with email) and
  instructions. Do the same on a central drive via Central Drive Processing,
  and confirm it now publishes even with no venue.
- [ ] **Pre-placement talk + reporting-time clock** (after the migration
  above): on a department drive, pick a reporting time on the clock; answer
  "Yes → Offline" with a hall and a date & time; as an eligible student
  check the drive page shows "8:30 AM" and "In person at … · date". Then
  switch it to Online with a link and check the join link; then "No" and
  check the talk disappears. On a central drive (Central Drive Processing)
  answer "No" and confirm the Super Admin's PPT link is no longer shown to
  that department's students. If an older drive's reporting time was typed
  as a sentence, its card now says "Saved earlier as …" — re-pick it.
- [ ] **Global Reports comparison** (Phase 10, Item 20): as Super Admin, open
  Global Reports and check the per-department Eligible / Applied / Placed
  bars and the Active Drives by Department chart.

- [ ] **UI audit: check the responsive fixes on real phones (2026-10-01).** On an iPhone (Safari) and an Android phone (Chrome), signed in to the test environment: the student profile (section selector, typing into fields with the keyboard open, unsaved-changes prompt on Back), the "Filters" panel on admin tables (opens, Apply, closes), dialogs (scroll with the keyboard open, close button), and landscape. Also sign in once as Department Admin and as Super Admin and open Students, Drives, Settings and Reports at phone width. Browser emulation cannot confirm iOS input zoom, safe areas or the on-screen keyboard. *Unlocks: closing the UI audit.*

- [ ] **Start the local server on the test database while production is behind.** Use `npm run dev:test` (not `npm run dev`). Plain `dev` reads `.env`, whose production database is missing the ban and package migrations, so the student dashboard and roster fail. Run only one dev server or build at a time — two processes share `.next` and break each other. *Unlocks: local testing without the "StudentDriveBan does not exist" errors.*

## 4. Once a year

- [ ] **On or soon after July 1, open the Super Admin dashboard** — or
  schedule the script below to run on July 1.
  *Helps with:* recording the new academic year and sending "New Drive
  Available" to the batch that just became final year (Phases 2 and 5). Year
  levels change on their own; the notifications wait for this.

  ```bash
  npx tsx scripts/record-academic-cutover.ts <super-admin-email>
  ```
  Safe to run more than once.

## 5. Housekeeping

- [ ] **Know the `integration-tests` Neon branch exists.** It is a copy of
  production that `npm run test:integration` writes test data into (and
  cleans up). Leave it in place — the tests need it. It counts toward the 10
  branches on the free plan (4 used now). If it ever drifts from production's
  schema after a new migration, reset it from its parent in Neon (Branches →
  integration-tests → Reset from parent). The tests refuse to run against
  production.

- [ ] **Delete the Neon backup branches once the site has run fine for a
  while** (Neon → Branches): `pre-drop-lifecycle-backup-20260929` (taken
  before Phase 2) and `pre-drive-window-backup-20260930` (before Phase 3).
  They are the undo for those database changes; keep them until you are
  confident. The free plan allows 10 branches.
- [ ] **Merge `test` into `main`** when the test deployment is checked
  (GitHub → Pull request `test` → `main`).
- [ ] **Decide what to do with `context/Oxford Design System-handoff.zip`** —
  it is kept out of every commit. Delete it, or say if it should be committed.

## 6. Decisions or information I need from you

- [ ] **Drive students list at scale (UI audit F18).** Keep evaluating up to 3,000 students per request (≈52 KB to the phone), or invest in cached/precomputed eligibility so the list can be paged on the server. Details in `progress-tracker.md` → Open questions. *Unlocks: F18.*

- [ ] **Should a department's own drive start as a Draft?** (Admin Drive
  Management redesign.) Today it is published the moment it is posted and
  edited with the drive form; the redesign spec wanted it to go through the
  same 7-step draft wizard as a Super Admin drive. That needs a backend change
  (create it unpublished, extend saving/readiness/publishing to department
  drives, move the student notification to publish). Say if you want it.


- [x] **Item 13 — drive-posting card redesign:** done — one "Drive Day
  Logistics" card (all 8 fields, all optional, three grouped sections) used
  by both a department's own drives and Central Drive Processing.
- [ ] **Item 4 — calendar bug:** which field the calendar belongs to, and a
  screenshot of the problem.
- [x] **Item 17 — batch filter:** done in Phase 8 — Graduated added, and any
  combination of 3rd/4th/Graduated can be selected at once.
- [x] **One definition of "Placement Rate"** — decided: placed ÷ eligible
  (registered, and opted in or already placed). Every dashboard now uses it.
- [x] **Item 20 — department comparison** — decided: it lives on the Super
  Admin's Global Reports (Eligible/Applied/Placed per department, and active
  drives per department). Department admins still see only their own.
- [x] **Super Admin directory filters** — decided: a separate **Has backlogs**
  toggle, combinable with the three statuses. Pending and Opted Out stay
  folded into Not yet eligible.

### Higher-package rule for placed students (2026-10-01) — to switch it on

- **Apply migration `20261015000000_package_upgrade_policy` to production**
  together with `20261014000000_offer_rejection_ban` (below), using a Neon
  backup branch first. It ships **disabled** at X = 1.50 and confirms no
  amounts. *Unlocks:* the rule, the settings card and the confirmation screens.
- **Confirm package amounts as annual INR CTC in LPA.** Super Admin → Settings
  → Drive package confirmations for open drives. Department admins confirm
  their placed students' current offers in the student dialog. For a range, use
  the guaranteed minimum; never enter a monthly stipend or a foreign amount.
  *Unlocks:* any placed student whose offers and target drive are all confirmed
  (anything unconfirmed is refused, never assumed).
- **Turn the rule on** in Super Admin → Settings → Higher-package opportunities,
  choosing X (1.00–10.00). Then click "Process pending drive notifications"
  until the queue is empty, or let the daily job (03:45 UTC, needs
  `CRON_SECRET`) work through it. *Unlocks:* placed students seeing and applying
  to drives strictly above highest offer × X.

### Offer-rejection bans (2026-10-01) — before anyone uses it

- **Apply migration `20261014000000_offer_rejection_ban` to production** —
  with the usual process: Neon backup branch first, then
  `npx prisma migrate deploy`. It was rehearsed and fully tested on the
  isolated test branch. It is additive: no existing placement is reclassified
  and no ban is created for past revocations. Default policy: 4.
  **Until it is applied, the running app against production will error** on
  pages that read placements or settings, because the generated database client
  already expects the new columns. (A parallel feature's migration,
  `20261015000000_package_upgrade_policy`, is in the same position.)
  *Unlocks:* the feature, and a working dev server against production.
- **Set `CRON_SECRET`** in the deployment (it is shared with the file cleanup
  job). *Unlocks:* the scheduled `/api/internal/bans/reconcile` run (daily
  03:30), which counts drives whose window opens with nobody visiting. The
  feature is correct without it; it just keeps counting order close to real
  time. On a Vercel plan that allows it, the job can run hourly.
- **Review the default count (4)** under Super Admin → Settings → Offer
  rejection restriction.

### UI review handoff (2026-09-30) — three things only you can do

- **Restart the dev server once.** Two deprecated Clerk settings
  (`NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` / `..._SIGN_UP_URL`) were removed from
  `.env.local` and `.env.example`; the `..._FALLBACK_REDIRECT_URL` pair already
  there does the same job. *Unlocks:* the Clerk deprecation warning goes away.
  If your host (Vercel) has the two old variables set, delete them there too.
- **Run `npm run build` with the dev server stopped** and check the output has
  no image-quality or Clerk warnings. It was not run here because it overwrites
  `.next` under the running dev server. *Unlocks:* the handoff's last
  "definition of done" line.
- **Scroll through the landing page once in your own browser.** The test
  browser used during development does not run scroll animations, so three
  things were built but never watched running: the page holding still during
  the apply / notifications / "Two sides of placement" animations, the navbar
  hiding over the dark "connected" section, and the Chapter 04 cards sliding
  sideways as you scroll. *Unlocks:* sign-off on the landing page.
- **Only one dev server at a time.** Two were running (ports 3000 and 3001)
  and corrupted the shared `.next` folder. If pages start returning 500 or
  "Loading chunk failed": stop every dev server, delete `.next`, start one.
- **Production Clerk keys.** The app still uses a Clerk development instance.
  Create the production instance in the Clerk dashboard and set its
  `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` on the production
  host. *Unlocks:* no "development keys" warning, real sign-in limits.

---

### Already done (for reference)

- Database changes for Phases 1, 2 and 3 are applied on production (you ran
  `npx prisma migrate deploy` each time). Phases 4, 5 and 6 needed none.
- Decisions recorded: batch = expected passout year; year level derived,
  changing on July 1; 48-hour undo; one drop per student per year; semester 8
  needs semesters 1–6 marks only; uploaded marks count without verification;
  eligibility notifications also on July 1 and on undo.
