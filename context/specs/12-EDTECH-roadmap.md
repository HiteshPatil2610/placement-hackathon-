UNIT 12 — EDTECH IMPLEMENTATION ROADMAP (PARTS 1–3), DEMO MODE AND HACKATHON DEMO

Recorded 2026-11-30 from how the owner requested the work. Historical
specs describe the request; `architecture.md` and `progress-tracker.md` are
the current truth.

SOURCE

`CampusHire_EDTECH_Implementation_Plan.pdf` (prepared against main @ bcc6f08,
26 Nov 2026). Three parts:
- Part 1, quick wins: 1.1 eligibility explanations, 1.2 profile resume PDF,
  1.3 operational reports and Excel export.
- Part 2, foundations: 2.1 skill evidence, 2.2 consent and data rights,
  2.3 eligibility appeals, 2.4 cohort analytics, 2.5 calendar and clash
  prevention, 2.6 tenants, 2.7 human review, 2.8 accreditation packs.
- Part 3, greenfield: 3.1 GitHub evidence, 3.2 skill graph, 3.3 learning
  paths, 3.4 mock drive, 3.5 interventions, 3.6 demand agent, 3.7 forecast,
  3.8 AI drafting, 3.9 recruiter workspace, 3.10 outreach, 3.11 fairness.

OWNER DECISIONS

1. Implement the three parts one by one.
2. "Don't make those features real working for now": build them on dummy
   data to show how they work, and build the real version only where it is
   easy and quick. Result: Part 1 real; Parts 2 and 3 previews on sample
   data, with their pure rules written for real and tested.
3. "Make a complete dummy process … keep those functions in the project":
   run the whole site without Clerk or Neon, with a dummy sign-in close to
   the real one, keeping the real code paths. Result: demo mode
   (`npm run demo`).
4. Code lives in the owner's repository HiteshPatil2610/placement-hackathon-
   (`origin`); the original repository is `upstream`.
5. Next step after the three parts: polish for a hackathon presentation
   (demo tour, demo data, presenter guide).
6. Approved fixes found on the way: the stale User-delete integration test,
   and department open-drive counts that ignored published campus drives.

CONSTRAINTS (from the plan and the context files)

- One eligibility evaluator; explanations read it and never re-judge.
- No schema changes for previews; no data written by a preview.
- Every preview is labelled as sample data that is not saved.
- AI only drafts or recommends; a person approves anything that affects a
  candidate.
- Demo mode can never run in a production build.
