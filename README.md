# CampusHire

A **campus placement management system** for a single college. Students build one verified profile and apply to the drives they qualify for; department admins run their department's students and drives; the placement cell (super admin) oversees the whole institution.

Built as one **Next.js (App Router)** application with **TypeScript**, **Prisma**, **PostgreSQL (Neon)**, **Clerk** authentication and **Tailwind CSS**.

---

## What it does

| Role | How the account is created | What they can do |
| --- | --- | --- |
| **Student** | Signs up with a college email (verified by Clerk) | Build a seven-section profile, see only the drives they are eligible for, apply once per drive, track each application through its rounds, receive in-app notifications |
| **Department admin** | Invited by the super admin — no public sign-up | Manage the department's student roster, bulk-import students from Excel/CSV, configure and publish department drives, set eligibility rules, move applicants through recruitment rounds, record placements, post announcements |
| **Super admin (placement cell)** | Seeded / promoted by script | Manage departments and admin accounts, post central (master) drives for departments to configure, view institution-wide reports and placements, read the audit log, change system settings |

Other things worth knowing:

- **Eligibility is decided on the server.** One rule set (CGPA, backlogs, branch, batch) decides who sees a drive and who may apply.
- **Applications are final.** One per student per drive, saved with a snapshot of what was submitted; no editing or withdrawing.
- **Everything important is audited**, and the audit log is append-only.
- **Uploaded files are private.** They live in a private Vercel Blob store and are served only through an authenticated, audited route.
- **Notifications are in-app only** in V1 (the only emails are Clerk's sign-up verification and admin invitations).

Out of scope for V1: resume builder, AI resume analysis, readiness scores, multi-college support, payments, native mobile apps. The full scope is in [`context/project-overview.md`](context/project-overview.md).

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 18 |
| Language | TypeScript |
| Database | PostgreSQL on Neon |
| ORM | Prisma 6 |
| Authentication | Clerk |
| Validation | Zod |
| Styling | Tailwind CSS 3 + the project's own "Oxford" design tokens (`app/globals.css`) |
| Icons | lucide-react |
| File storage | Vercel Blob (private store for student files, public for company logos) |
| Spreadsheets | SheetJS (`xlsx` 0.20.3) for roster import |
| Testing | Vitest (unit, integration, Blob and live-file suites) |
| Deployment target | Vercel |

---

## Architecture

One deployable application. The frontend and backend live in the same repository but are kept logically separate:

```
Page / component  (app/, components/)
        │
        ▼
Server action or route handler  (features/*/actions, app/api/)
        │
        ▼
Business logic and queries  (features/)
        │
        ▼
Prisma  (lib/prisma.ts)
        │
        ▼
PostgreSQL (Neon)
```

Rules the codebase follows:

- Pages stay thin; business logic lives in `features/`.
- The client never talks to the database. It calls server actions or `/api` routes.
- Every input is validated with Zod on the server; client-side checks are a convenience only.
- Authentication and role checks happen on the server on every request (`middleware.ts`, `lib/auth.ts`).
- Environment variables are read and validated in one place, `lib/env.ts`.

The detailed design is in [`context/architecture.md`](context/architecture.md) and the coding rules in [`context/code-standards.md`](context/code-standards.md).

---

## Project structure

```
CampusHire/
├── app/
│   ├── (auth)/            Sign-in, sign-up, accept-invitation
│   ├── (student)/         Student dashboard, profile, drives, applications
│   ├── (admin)/           Department admin dashboard, students, drives, import
│   ├── (super-admin)/     Institution overview, departments, admins, reports, audit log
│   ├── notifications/     Notifications page (all roles)
│   ├── api/               Route handlers: admin, files, students, webhooks, security, internal
│   ├── page.tsx           Public landing page
│   ├── layout.tsx
│   └── globals.css        Design tokens and shared component styles
│
├── components/
│   ├── landing/           The public landing page (sections, motion, illustrations)
│   ├── auth/              Sign-in / sign-up shell around Clerk
│   ├── students/  drives/  admin/  audit/  notifications/
│   ├── shared/            App shell, sidebar, shared widgets
│   └── ui/                Base UI components
│
├── features/              Business logic, one folder per feature
│   ├── students/  drives/  applications/  recruitment/
│   ├── excel-import/  exports/  departments/  admin-accounts/
│   ├── notifications/  announcements/  audit/  settings/  skills/  dashboard/
│
├── lib/                   Prisma client, auth, env, files, security, audit, utilities
├── prisma/                Schema, migrations, seed
├── scripts/               One-off scripts (admin setup, backfills, verification, backup)
├── context/               Project documentation (start here — see below)
├── docs/                  Setup, architecture, guides, design, planning, reports, security
├── public/landing/        Landing page screenshots and intro video
├── middleware.ts          Auth, route protection and the content security policy
└── package.json
```

### Server actions or API routes?

- **Server actions** for the app's own mutations: saving a profile, posting a drive, applying, moving an applicant.
- **API routes** for file uploads and downloads, the Clerk webhook, exports, and anything that needs real HTTP status codes and headers.

---

## Run the demo (no accounts needed)

To see the whole product on fictional data, with no Clerk or Neon account:

```bash
npm ci
npm run demo
```

Then open **http://localhost:3000/demo-tour**: one-click sign-in as a student,
a department admin or the placement officer, a guided walkthrough, and the
status of every roadmap item. It needs PostgreSQL installed locally; the demo
runs its own private database in `.demo-db/`. `npm run demo:reset` starts
over. Presenting? See [docs/guides/hackathon-demo.md](docs/guides/hackathon-demo.md).

## Getting started

### 1. Prerequisites

- Node.js 18.18 or newer (the minimum for Next.js 15)
- A Neon (PostgreSQL) database
- A Clerk application
- A Vercel Blob store (optional for local work without uploads)

### 2. Install

```bash
npm install
```

### 3. Configure the environment

Copy `.env.example` to `.env.local` and fill it in. The example file documents every key. The main ones:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon connection strings (pooled and direct) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk keys |
| `CLERK_WEBHOOK_SECRET` | Verifies Clerk webhooks (optional locally) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-in`, `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Both `/` — the landing page sends each role to its own dashboard |
| `NEXT_PUBLIC_APP_URL` | Where the app is reachable (used in admin invitation links) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for uploads |

The app refuses to start if a required variable is missing or malformed.

Step-by-step guides: [`SETUP.md`](<docs/setup/SETUP.md>), [`CLERK_SETUP.md`](<docs/setup/CLERK_SETUP.md>), [`NEON_SETUP.md`](<docs/setup/NEON_SETUP.md>), [`ADMIN_SETUP.md`](<docs/setup/ADMIN_SETUP.md>).

### 4. Prepare the database

```bash
npx prisma generate
npx prisma migrate deploy
```

> **Do not run `prisma migrate dev` or a reset against the shared Neon database.** Migrations here are additive and rehearsed on a Neon branch first. The process is in [`context/code-standards.md`](context/code-standards.md).

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

> **Run only one process against the `.next` folder.** A production build next to a running dev server, or two dev servers on different ports, corrupt each other (pages return 500, "Loading chunk failed"). If that happens: stop everything, delete `.next`, start one dev server.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build (stop the dev server first) |
| `npm run start` | Serve the production build |
| `npm run lint` | Lint |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:watch` / `test:ui` | Tests in watch mode / with the Vitest UI |
| `npm run test:integration` | Database integration tests (needs an isolated Neon branch) |
| `npm run test:blob` / `test:live-files` | Storage tests against a real Blob store |
| `npm run db:seed` | Seed the database |
| `npm run db:backup` | Back up the database |

One-off maintenance scripts (creating the first super admin, backfills, verification) are in `scripts/`.

---

## The public landing page

`/` is a guided tour of the product for signed-out visitors: what CampusHire is, the problem it replaces, the student's journey, the placement cell's side, the seven-stage drive lifecycle, and a role choice. It is presentation only — it reads nothing but the session — and lives entirely in `components/landing/`. After sign-in everyone returns to `/`, where "Go to dashboard" opens the dashboard for the role stored on their account.

Reference: [`docs/design/landing-page.md`](<docs/design/landing-page.md>).

---

## Documentation

Browse the [documentation index](docs/README.md) for all guides, specifications, and reports.

The `context/` folder is the project's working documentation. Read it in this order before making changes:

1. [`context/project-overview.md`](context/project-overview.md) — product definition, features, scope
2. [`context/architecture.md`](context/architecture.md) — system structure, boundaries, invariants
3. [`context/ui-context.md`](context/ui-context.md) — the Oxford design language: colours, type, components
4. [`context/code-standards.md`](context/code-standards.md) — implementation rules
5. [`context/ai-workflow-rules.md`](context/ai-workflow-rules.md) — how work is scoped and delivered
6. [`context/progress-tracker.md`](context/progress-tracker.md) — what is done, what is in progress

Also useful:

- [`docs/planning/owner-action-items.md`](<docs/planning/owner-action-items.md>) — steps only the owner can do (deployment, keys, sign-offs)
- [`docs/design/app-patterns.md`](<docs/design/app-patterns.md>) — page and component patterns for signed-in screens
- [`docs/design/landing-page.md`](<docs/design/landing-page.md>) — the landing page
- [`docs/security/`](docs/security) — security hardening notes and verification reports

---

## Branches

| Branch | Use |
| --- | --- |
| `main` | Stable |
| `test` | Integration branch where current work lands before `main` |
| feature / fix branches | Short-lived, merged into `test` |

---

## Status

All V1 backend and frontend units are complete, and a security hardening pass is finished in code. The app has not been deployed yet: production Clerk keys, the Vercel environment, enforcing the content security policy and the production database role are still to do. The current state is in [`context/progress-tracker.md`](context/progress-tracker.md) and the remaining owner steps in [`docs/planning/owner-action-items.md`](<docs/planning/owner-action-items.md>).
