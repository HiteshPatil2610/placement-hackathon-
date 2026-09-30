# CampusHire — Landing Page Reference

The public page at `/`, rebuilt (2026-09-29) from
`CampusHire_Landing_Page_Redesign_Blueprint.md` as a **guided tour of the
product**: intro video → what CampusHire is → the problem → the student's
journey → the placement cell's → how both connect → choose your role → act.
Visual language: Oxford (`ui-context.md` §1). Product imagery: **real
screenshots of CampusHire pages only** — no stock or generated images.

---

## 1. Files

| File | Role |
| --- | --- |
| `app/page.tsx` | Server entry. Reads the Clerk session (→ `isAuthenticated`, role → `dashboardHref`) and the `campushire_intro_seen` cookie (→ `showIntro`, signed-out first visits only). |
| `components/landing/landing-page.tsx` | Client composition: intro state, chapters, motion hook, contact toast. |
| `components/landing/landing-content.ts` | All copy and fixed data: screens, chapters, drives, rounds, lifecycle, etc. Edit words here. |
| `components/landing/intro-overlay.tsx` | Sections 00/01: video, controls, the mark-to-navbar handover. |
| `components/landing/product-shot.tsx` | A real screenshot in the Oxford chassis (black bezel, gold hairline, route bar). |
| `components/landing/use-landing-motion.ts` | The one scroll listener: progress line, navbar state, reveals, parallax, scene progress/steps, active chapter. |
| `components/landing/landing-background.tsx` | Fixed backdrop: grid + fading dot matrix, three drifting colour washes that rearrange per chapter (`data-chapter` on `.lp`), two gold beams riding the grid lines with scroll progress, paper grain. Still under reduced motion. |
| `components/landing/count-up.tsx` | Animated figures (keeps padding "04", groups "1,240"). |
| `components/landing/sections/*.tsx` | One file per section (list below). |
| `components/landing/landing.css` | Every landing style, scoped under `.lp`. |
| `public/landing/campushire-intro.mp4` | Promo v2, re-encoded 1280×720 H.264 + AAC, faststart, 2.6 MB. |
| `public/landing/intro-poster.jpg`, `intro-final.jpg` | First / last frame. |
| `public/landing/screens/*.jpg` | Real product screenshots, 1440×900 (see §5). |

Platform changes this needed: `media-src 'self'` in the CSP and
`autoplay=(self)` in the Permissions-Policy (`lib/security/headers.ts`, both
pinned by `lib/__tests__/security-headers.test.ts`), and `mp4|webm` added to
the middleware's static-file exclusion (otherwise the video redirected to
sign-in).

---

## 2. Sections

| # | Section | File | Behaviour |
| --- | --- | --- | --- |
| 00–01 | Intro video + handover | `intro-overlay.tsx` | Full-screen, autoplays muted; progress line, Pause/Play, Sound, **Skip intro** (also Esc). On end or skip the video fades, the Oxford mark appears and flies (FLIP, Web Animations) to the navbar brand while the nav and page form beneath. Skip = shorter version of the same. Sets the cookie; never replays unasked. "Watch intro" replays it (with sound). Autoplay blocked → "Play introduction" button. |
| — | Navbar + chapter rail | `landing-nav.tsx` | Product · Students · Placement Cell · How it works; Watch intro; Login (or Go to dashboard). Compacts after scroll. Right-edge rail (≥1180px) shows the current chapter. |
| 02 | Hero | `hero-section.tsx` | "One platform. The entire placement journey." Real student dashboard with the journey assembling around it: profile → eligible drive → application → rounds → placed, joined by drawn connectors. |
| 03 | Problem | `problem-scene.tsx` | Pinned. Scattered tools (Excel, WhatsApp, email, PDFs, forms…) converge and resolve into one organised CampusHire panel. |
| 04 | One profile | `profile-scene.tsx` | Pinned, 3 steps. Real profile page; "Build once / Keep it structured / Use it everywhere"; the 7 sections light up; the profile's outputs appear. |
| 06 | Right drives | `drives-scene.tsx` | Pinned, 4 steps. 12 drives → eligibility engine → 5 eligible → 3 relevant → the real drives page. |
| 07 | One-click apply | `apply-section.tsx` | Plays once: cursor presses Apply → "Applied" → snapshot. Real application review dialog (verified records locked, the rest auto-filled). |
| 08 | Track every round | `rounds-scene.tsx` | Pinned, 5 steps. Applied → Shortlisted → Technical → HR → Selected; nodes stay completed; success state. Real applications page behind. |
| 09 | Updates | `updates-section.tsx` | Plays once: notifications arrive, stack shifts, newest takes focus, folds into "Your placement command center". Real notifications page. |
| 10 | Student → placement cell | `perspective-scene.tsx` | Pinned, dark. The student dashboard shrinks to one dot among the campus; dots regroup by department. |
| 11 | Command center | `command-center.tsx` | Builds in order: real Institutional Overview → KPIs → department chart → live drives (labelled **Illustrative figures**); plus the real Global Reports and Central Drives screens. |
| 12 | Drive lifecycle | `lifecycle-scene.tsx` | Pinned, 7 steps: Receive → Configure → Eligibility → Publish → Apply → Track → Select; the real screen for each stage crossfades. |
| 13 | Everything connected | `connected-section.tsx` | Dark. Student side ↔ CampusHire ↔ placement cell; five connections draw in turn; hover/focus a label to light its path. |
| 14 | Ecosystem | `ecosystem-section.tsx` | Replaces the old stats band: the system drawn as a tree. Lists instead on phones (and as screen-reader text). |
| 15 | Role selection | `role-select.tsx` | "I'm a Student" / "I'm a Placement Administrator"; hover/focus brings that side's real dashboard forward. Both log in at `/sign-in` and return to this page; "Go to dashboard" then opens the dashboard of the role stored on the account (`dashboardDestination`). |
| 16 | Final CTA | `final-cta.tsx` | Pinned briefly: the pieces converge and collapse into CampusHire; "Your placement journey starts here." |
| 17 | Footer | `landing-footer.tsx` | Platform / Access / Resources; giant wordmark with parallax. |

**Deliberate deviation from the blueprint:** section 05 (Profile → Resume →
AI analysis) is not built. The resume builder, AI analyzer and numeric
readiness score are **out of scope for V1** (`project-overview.md`) and have
no real screens; the landing page no longer advertises them. The profile's
real outputs (eligibility, auto-filled forms, snapshot, placement record)
take their place in section 04.

---

## 3. Motion system

- **Pinned scenes** (`data-scene`, `data-steps`, `--scene-h` in CSS): the hook
  writes `--p` (0–1) and `data-step`; CSS turns them into transforms and
  opacity. Each scene's `.lp-sticky` child is `position: sticky`.
- **Arrival sequences** (`data-reveal` → `.is-in`, once): apply, updates,
  command center, connected, ecosystem hang their delays off it.
- **Intro handover**: `data-intro` on the root (`playing` → `leaving` →
  `closed`) hides the nav and page, then lets them form.
- Only transform/opacity animate continuously; one rAF-throttled listener;
  off-screen scenes are skipped.
- **Static mode** (`prefers-reduced-motion` or ≤760px): every scene shows its
  settled state, captions stacked, overlays in the flow; no parallax; count-ups
  show final values; the auto intro never plays under reduced motion.

## 4. Accessibility

One `h1`, `h2` per section; skip link; the intro is a labelled modal dialog
with keyboard controls (Esc skips) and focus handed to the hero afterwards;
decorative layers `aria-hidden` with text equivalents (timeline, chart table,
ecosystem lists, notifications list); status never by colour alone.

## 5. Real screenshots

Captured 2026-09-29 from the running app at 1440×900 (stitched from four
2×-scaled tiles for sharpness) with a test student filled through the app's
own forms (Aditi Sharma, COMP, 2023-27; one real application to the Google SDE
drive). Files in `public/landing/screens/`:

| Key | File | Status |
| --- | --- | --- |
| studentDashboard | `student-dashboard.jpg` | captured |
| studentProfile | `student-profile.jpg` | captured |
| studentDrives | `student-drives.jpg` | captured |
| studentDriveDetail | `student-drive-detail.jpg` | captured |
| studentApplyReview | `student-apply-review.jpg` | captured |
| studentApplications | `student-applications.jpg` | captured |
| studentNotifications | `student-notifications.jpg` | captured |
| superAdminDashboard | `super-admin-dashboard.jpg` | captured (Institutional Overview) |
| cellDrives | `cell-drives.jpg` | captured (Central Drives workspace) |
| cellPostDrive | `cell-post-drive.jpg` | captured (Post Drive) |
| cellDriveApplications | `cell-drive-applications.jpg` | captured (a drive's applicants) |
| cellReports | `cell-reports.jpg` | captured (Global Placement Reports) |

The placement-cell screens come from the Super Admin; no department admin
session was available, so department-only pages (department dashboard, Excel
import, the 7-step department configuration) are not pictured. Adding them
later: capture at 1440×900 into `public/landing/screens/`, add a `screen()`
entry in `landing-content.ts`, and point the section at it.

**Retouched (2026-09-30).** Every file was then retouched pixel-by-pixel so the
page keeps its real layout, sidebar, cards and Oxford styling but shows
presentable data instead of test junk: the faint page-grid lines were removed
from the canvas; test values ("eg", "xyz", "qwerui", "lab no 107", a typo'd
requirement, the owner's name/email) were replaced in Schibsted Grotesk with one
fictional set — Northwind Labs / Software Engineer / 12 LPA, Bluepeak
Analytics / Data Analyst / 8.5 LPA, Stratus Systems / Product Designer / 9 LPA
(same names as the landing's own drive cards); empty lists, tables and charts
were filled (3-row applications table, 5-row applicants table with dept cards,
department table, report bars, Post Drive form values, a third drive in
Central Drives); the admin footer reads "Placement Cell". Figures are
illustrative (1,240 students, 862 placed, six departments that sum correctly).
The student's own record (Aditi Sharma, COMP, 8.4) is unchanged. Originals
are not kept in the repo; to redo a screen, recapture it and re-apply the
edits (they were scripted with `sharp` + `@napi-rs/canvas`, not committed).

To refresh a screenshot: sign in as that role, open the page at 1440×900 and
replace the file (same name, 1440×900 JPEG) — then retouch it the same way so
no test data shows.

## 5a. Responsive, navigation and accessibility rules (UI review, 2026-09-30)

- **Compact menu (≤980px):** `landing-nav.tsx` shows a menu button; the panel
  lists the four chapters, Watch introduction and the access actions. It is a
  small dialog: focus moves in and is trapped, Escape / outside click closes,
  focus returns to the button (or to the target heading after a link).
- **Section links** (`jump` in `landing-page.tsx`): scroll to the chapter, put
  `#id` in the URL, focus the chapter's heading. If smooth scrolling has not
  moved the page after 450ms (browser not painting), it jumps instantly. A jump
  sets `data-lp-jumping` on `<html>` so `useSequenceHold` does not stop it.
- **Scroll hold** (`use-sequence-hold.ts`): apply, updates and connected
  sections hold the page until their one-shot animation ends.
- **`data-hide-nav`** on a section hides the navbar while it covers the top.
- **Intro:** a white "Skip to site" button sits top-right from the first frame;
  skipping is remembered by the cookie; a timeout closes the intro even if the
  handover animation never runs.
- **Contrast:** `.lp` overrides `--text-muted` to `#6b6b6b` (5.3:1 on white);
  inactive step captions are 0.78 opacity; footer base text `#9a9a9a`.
- **Phones (≤760px):** chapter numerals hidden (≤980px); screenshots crop to
  the page's working area (no sidebar, ~2× larger); section padding 64px;
  the rounds section shows a lead + three benefits; minimum label sizes;
  the department scene uses compact labels and a fixed 320px field.
- **Connected list** is a plain `<ul>` with decorative dots, not buttons.

## 5b. Second review pass (2026-09-30)

- The page opens on the hero; the intro video is opt-in ("Watch
  introduction"). Portrait screens letterbox it and caption it.
- Pinned scene lengths (`--scene-h`, in vh): problem 170, profile 190, drives
  230, rounds 250, perspective 200, lifecycle 360, final 140.
- Phones: vertical application timeline; one-row funnel; department bar chart
  (`.lp-campus-bars`) instead of the dot field; drive gallery limited to three
  captioned screens (`SHOT_NOTES` in `lifecycle-scene.tsx`); every screenshot
  has a "View the full screen" link; the menu is full-height and locks scroll.
- Chapter rail: 28px targets, the active chapter's label stays visible.

## 6. Known gaps

- Department-admin-only screens not pictured (above).
- The command center's KPI and chart overlays are illustrative figures over
  the real overview (which shows the test database's small numbers); both
  are labelled.
- Contact details in the toast are placeholders (`placement@college.edu`).
- Figures on the command center and eligibility scene are illustrative and
  labelled so on the page.
