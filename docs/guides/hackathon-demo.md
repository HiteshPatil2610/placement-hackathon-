# Hackathon demo guide

How to run CampusHire's demo and present it. Everything in the demo is
fictional: the institute, companies, students and numbers.

## 1. Start it

Needs Node.js 22 and PostgreSQL installed locally (the demo runs its own
private database cluster, so no password or Neon account is needed).

```powershell
npm ci
npm run demo
```

Open **http://localhost:3000/demo-tour**. The first run takes about a minute
to set up the database; later runs start in seconds.

`npm run demo:reset` deletes the demo database; the next `npm run demo`
builds a fresh one.

## 2. The 30-second pitch

> Campus placement runs on spreadsheets and WhatsApp. Students don't know why
> they're not eligible, coordinators re-type the same data, and the placement
> office can't answer "how are we doing?" without a week of reconciliation.
> CampusHire puts students, department coordinators and the placement officer
> on one system, with eligibility decided in one place and explained to
> everyone, and with every AI suggestion kept under human control.

## 3. Five-minute flow

Use the buttons on `/demo-tour`; each one signs in as the right person and
opens the right page.

| # | Role | Open | Say | Try |
|---|------|------|-----|-----|
| 1 | Student | Drives | "Aarav only sees drives he qualifies for, decided on the server against his own record." | Open a drive. |
| 2 | Student | Drive detail | "He sees *why*: each rule, his value, what's missing or only provisional." | Point at the checklist. |
| 3 | Student | Resume Builder | "A placement-cell resume from his saved profile, one click to PDF." | Download PDF. |
| 4 | Dept admin | Reports | "Coordinators get the funnel, and the Excel file names every denominator." | Download report. |
| 5 | Dept admin | Approvals | "When an AI assistant suggests a shortlist, a person approves it, with a reason and an audit trail." | Reject without a reason, then approve. |
| 6 | TPO | Fairness Monitoring | "We watch outcomes by group. A gap opens a review; it never changes anyone's result by itself." | Switch to *Selected (offer)* · entry type. |

## 4. Ten-minute flow

The five-minute flow, plus:

- **Student · Self Assessment.** A timed mock drive and a report by topic;
  weak topics feed the learning path.
- **Student · Learning Path.** Switch target roles: only *verified* skills
  count, and every gap comes with a task that produces evidence.
- **Student · Privacy & Consent.** Per-use consent with a full history; try
  to withdraw the required placement consent.
- **Dept admin · Drive Calendar.** Book Seminar Hall A tomorrow 10–11 am: it
  clashes with the Nimbus talk and needs an override reason.
- **TPO · Recruiters.** Filter on verified Docker, untick fields, revoke the
  grant: the recruiter's search empties at once.
- **TPO · Cohort Analytics.** Every metric has a written definition; missing
  outcomes are shown as missing, not zero.

## 5. What's real and what's a preview

Be upfront about this; judges respect it.

- **Working end to end:** the core platform (registration and approval,
  profiles, drives and eligibility, applications and recruitment stages,
  placements, notifications, announcements, audit log) and roadmap Part 1:
  eligibility explanations (1.1), resume builder (1.2) and the department
  report (1.3).
- **Previews (Parts 2 and 3):** 23 interactive screens on sample data,
  labelled "Preview · sample data". Nothing on them is saved. The rules behind
  them (skill verification lifecycle, consent ledger, approvals, calendar
  clashes, skill gaps, mock scoring, fairness statistics, outreach
  recipients, recruiter search) are already written and unit-tested.
- **Not connected yet:** GitHub sign-in, email sending, AI model calls and a
  real recruiter login. These need outside accounts and database changes.

The `/demo-tour` page shows this status for all 22 roadmap items.

## 6. Likely questions

- **"Is the AI making decisions?"** No. AI only drafts or suggests. Every
  candidate-affecting action needs a named person to approve it, and the
  proposer can never approve its own proposal.
- **"How do you stop a student seeing someone else's data?"** Every query
  and action checks the signed-in user's role and department on the server,
  and the database itself refuses unsafe deletes and edits to history.
- **"Can this scale to several colleges?"** The Institutions preview (2.6)
  shows the planned tenant migration and the isolation tests that must pass
  first.
- **"Why should I trust the numbers?"** Each metric has a formula,
  denominator and owner, and missing data is reported as missing.
- **"What's the tech?"** Next.js App Router, TypeScript, Prisma and
  PostgreSQL (Neon in production), Clerk for sign-in, and about 2,000
  automated tests.

## 7. If something goes wrong

- **Port 3000 in use:** stop the other server and run `npm run demo` again.
- **Odd data after lots of clicking:** preview screens reset on reload.
  For the working features, run `npm run demo:reset`, then `npm run demo`.
- **"Could not find pg_ctl":** install PostgreSQL, or add its `bin` folder
  to `PATH`.
