# CampusHire — Landing Page Reference

The public page at `/`, rebuilt (2026-09-29) from
`CampusHire_Landing_Page_Redesign_Blueprint.md` as a **guided tour of the
product**: what CampusHire is → the problem → the student's journey → the
placement cell's → how both connect → choose your role → act. Visual language:
Oxford (`ui-context.md` §1).

_Last updated: 2026-09-30._ Since the first build: two external UI reviews were
applied (§5a, §5b), Chapter 04 became a horizontal story (§5c), and:

- **The page opens on the hero.** The intro video is opt-in ("Watch
  introduction"); it no longer plays before the page.
- **Product imagery:** real CampusHire screenshots, retouched so they show
  presentable data (§5) — except the seven drive-lifecycle cards, which use
  illustrations drawn in code in the design system (`stage-art.tsx`, §5c),
  because cropped screenshots were unreadable. No stock or AI-generated images.

---

## 1. Files

| File | Role |
| --- | --- |
| `app/page.tsx` | Server entry. Reads the Clerk session (→ `isAuthenticated`, role → `dashboardHref`). `showIntro` is `false`: the intro is opt-in. |
| `components/landing/landing-page.tsx` | Client composition: intro state, chapters, motion hook, `jump` (section links: scroll, URL hash, focus, instant fallback), contact toast. |
| `components/landing/landing-content.ts` | All copy and fixed data: screens, chapters, drives, rounds, lifecycle, etc. Edit words here. |
| `components/landing/intro-overlay.tsx` | Sections 00/01: video, controls, the mark-to-navbar handover. |
| `components/landing/product-shot.tsx` | A real screenshot in the Oxford chassis (black bezel, gold hairline, route bar). |
| `components/landing/use-landing-motion.ts` | The one scroll listener: progress line, navbar state, reveals, parallax, scene progress/steps, active chapter, `nav-hidden` for `data-hide-nav` sections. |
| `components/landing/use-sequence-hold.ts` | Holds the page still while a one-shot arrival animation plays (apply, updates, connected). Skipped in static mode and during a section-link jump. |
| `components/landing/stage-art.tsx` | The seven drive-lifecycle illustrations (design-system panels drawn in code). |
| `components/landing/chapter-art.tsx` | Decorative chapter wash (`Aurora`, full-bleed) and chapter mark (`ChapterMark`, in the flow above the heading; hidden ≤980px). |
| `components/landing/landing-background.tsx` | Fixed backdrop — Light Blue Atmosphere pilot (2026-10-01): pale canvas `--lp-canvas` #F2F6FC on `.lp`, a static blue light + two soft edged arcs at the upper right and a gold wash at the lower left (`.lp-bg-atmos`, `.lp-bg-arcs`). Replaced the grid + paper grain. No motion. |
| `components/landing/count-up.tsx` | Animated figures (keeps padding "04", groups "1,240"). |
| `components/landing/sections/*.tsx` | One file per section (list below). |
| `components/landing/landing.css` | Every landing style, scoped under `.lp`. |
| `public/landing/campushire-intro.mp4` | Promo v2, re-encoded 1280×720 H.264 + AAC, faststart, 2.6 MB. |
| `public/landing/intro-poster.jpg`, `intro-final.jpg` | First / last frame. |
| `public/landing/screens/*.jpg` | Product screenshots, 1440×900, retouched (see §5). |

Platform changes this needed: `media-src 'self'` in the CSP and
`autoplay=(self)` in the Permissions-Policy (`lib/security/headers.ts`, both
pinned by `lib/__tests__/security-headers.test.ts`), and `mp4|webm` added to
the middleware's static-file exclusion (otherwise the video redirected to
sign-in).

---

## 2. Sections

| # | Section | File | Behaviour |
| --- | --- | --- | --- |
| 00–01 | Intro video + handover | `intro-overlay.tsx` | **Opt-in** — opens only from "Watch introduction" (hero, navbar, menu), with sound. Progress line, Pause/Play, Sound, a white **Skip to site** button top-right from the first frame, **Skip intro** in the controls (also Esc). On end or skip the video fades, the Oxford mark flies (FLIP, Web Animations) to the navbar brand; a timeout closes it even if the animation never runs. Portrait screens letterbox the video and show a text caption. |
| — | Navbar, menu + chapter rail | `landing-nav.tsx` | Product · Students · Placement Cell · How it works; Watch intro; Login (or Go to dashboard). Compacts after scroll; slides away over `data-hide-nav` sections on desktop only. **≤980px:** a menu button opens a full-height panel (chapters, Watch introduction, access actions) that traps focus, locks page scroll, closes on Escape / outside click. Right-edge rail (>1180px): 44px targets, the active chapter's label stays visible. |
| 02 | Hero | `hero-section.tsx` | "One platform. The entire placement journey." Real student dashboard with the journey assembling around it: profile → eligible drive → application → rounds → placed, joined by drawn connectors. |
| 03 | Problem | `problem-scene.tsx` | Pinned. Scattered tools (Excel, WhatsApp, email, PDFs, forms…) converge and resolve into one organised CampusHire panel. |
| 04 | One profile | `profile-scene.tsx` | Pinned, 3 steps (>1100px). Real profile page; "Build once / Keep it structured / Use it everywhere"; the 7 sections light up; the profile's outputs appear. 981–1100px: stacked, the 3 steps play in pass mode. Compact screens (≤980px or ≤600px tall): readable stacked captions and the completed illustration. |
| 06 | Right drives | `drives-scene.tsx` | Pinned, 4 steps. 12 drives → eligibility engine → 5 eligible → 3 relevant → the drives page. Ineligible cards dim to 0.5 (never near-white). Phones: one-row funnel. |
| 07 | One-click apply | `apply-section.tsx` | Plays once, **page held** until it ends (3.5s): cursor presses Apply → "Applied" → snapshot. Application review dialog behind. |
| 08 | Track every round | `rounds-scene.tsx` | Pinned, 5 steps. Applied → Shortlisted → Technical → HR → Selected; nodes stay completed; success state. Phones / reduced motion: a lead + three benefits and a vertical timeline. |
| 09 | Updates | `updates-section.tsx` | Plays once, **page held** (5.9s): notifications arrive, stack shifts, newest takes focus, folds into "Your placement command center". Wide screenshot column. |
| 10 | Student → placement cell | `perspective-scene.tsx` | Pinned, dark. The student dashboard shrinks to one dot among the campus; dots regroup by department (COMP, IT, EXTC, CHEM, MECH, INSTRU) with "% placed". Phones: a ranked bar chart instead. |
| 11 | Command center | `command-center.tsx` | Builds in order: Institutional Overview → KPIs → department chart → live drives (labelled **Illustrative figures**), as haloed floating cards over a slightly dimmed screenshot; plus Global Reports and Central Drives. |
| 12 | Drive lifecycle | `lifecycle-scene.tsx` | **Horizontal story** (§5c): pinned ~4.5 screens, seven cards move sideways with the scroll; Previous / Next and clickable progress steps; one illustration per stage. Phones: vertical expandable timeline. |
| 13 | Everything connected | `connected-section.tsx` (`#connected`) | Dark, `data-hide-nav`. Student side ↔ CampusHire ↔ placement cell; five connections draw in turn while the **page is held** (3.7s), framed from the section's top. The list below is plain text; pointing at a row lights its path. |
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
  opacity. Each scene's `.lp-sticky` child is `position: sticky`. Lengths (vh):
  problem 170, profile 190, drives 230, rounds 250, perspective 200,
  lifecycle 450, final 140.
- **Step captions** leave in 140ms and arrive after a 160ms delay, so two
  phrases never share a line.
- **Arrival sequences** (`data-reveal` → `.is-in`, once): command center,
  ecosystem. **Held sequences** (`useSequenceHold`): apply, updates, connected
  — the page glides to frame the stage, `.is-in` starts the CSS animation, and
  wheel / touch / scroll keys are swallowed until it ends.
- **Intro handover** (when watched): `data-intro` on the root (`playing` →
  `leaving` → `closed`) hides the nav and page, then lets them form.
- Only transform/opacity animate continuously; one rAF-throttled listener;
  off-screen scenes are skipped.
- **Static mode** (`prefers-reduced-motion`, ≤980px wide, or ≤600px tall): every scene shows its
  settled state, overlays in the flow, no holds, no parallax; count-ups show
  final values; nothing waits on a scroll trigger.
- **Pass mode** (exception to the above, not under reduced motion): a scene
  with `data-scene-pass="<selector>"` whose stage is not pinned at the current
  width (stacked layout) still steps — `--p` / `data-step` follow that
  element passing into view (0 as its top rises past 85% of the window, 1
  once its bottom has). Used by profile (`.lp-profile-film-interface`, ≤1100px),
  and on phones by problem (`.lp-organised`), drives (`.lp-drive-grid`), rounds
  (`.lp-timeline`), perspective (`.lp-campus-bars`) and lifecycle
  (`.lc-track`). Their phone in-between states live in the "Pass mode on
  phones" block at the end of `landing.css` (captions light in turn; problem
  rows fill; drives keep ineligible cards faded rather than removing them;
  perspective bars empty → grey → department values; lifecycle stages fill
  navy as reached). The final CTA stays static on phones (its converge
  animation is hidden there).
- **Testing note:** an embedded or background browser that does not run
  animation frames never advances scroll-linked state; set `--p` / `data-step`
  by hand to inspect a step there.

## 4. Accessibility

One `h1`, `h2` per section; skip link; section links move focus to the target
heading and update the URL hash; the compact menu is a focus-trapped dialog;
the intro is a labelled modal dialog with keyboard controls (Esc skips);
decorative layers `aria-hidden` with text equivalents (timeline, chart table,
ecosystem lists, notifications list, lifecycle illustrations via `aria-label`);
status never by colour alone; small muted text is `#6b6b6b` on white (5.3:1);
stage controls are real buttons with 44px targets and visible focus; off-stage
lifecycle cards are `inert`.

## 5. Screenshots (real pages, retouched)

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
- **`data-hide-nav`** on a section hides the navbar while it covers the top on desktop; compact navigation stays available.
- **Intro:** a white "Skip to site" button sits top-right from the first frame;
  skipping is remembered by the cookie; a timeout closes the intro even if the
  handover animation never runs.
- **Contrast:** `.lp` overrides `--text-muted` to `#6b6b6b` (5.3:1 on white);
  inactive step captions are 0.78 opacity; footer base text `#9a9a9a`.
- **Small phones (<640px):** chapter numerals hidden (≤980px); screenshots crop to
  the page's working area (no sidebar, ~2× larger); section padding 64px;
  the rounds section shows a lead + three benefits; minimum label sizes;
  the department scene uses compact labels and a fixed 320px field.
- **Connected list** is a plain `<ul>` with decorative dots, not buttons.

### Responsive verification, 2 October 2026

The compact layout now covers tablets and short landscape windows. CSS and
`STATIC_MOTION_QUERY` use the same 980px width / 600px height limits. Desktop
units have a 1px floor so laptop text is not reduced to 80% of its intended size.
The compact profile uses three stacked captions and a complete illustration;
its meter is hidden because there is no pinned sequence in this mode.

Navigation targets are at least 44px. The compact header remains available
over dark chapters, the menu isolates background controls, and chapter jumps
unlock the page before handing focus to the heading. At widths up to 380px,
the header's access action is available in the menu and hero instead of
squeezing the menu button. Tablet cards retain useful columns, phone footer
controls have larger targets, and the footer wordmark fits narrow screens.
Intro captions leave space for playback controls on short phones; short
landscape video frames use `object-fit: contain`.

See [the responsive review](LANDING_RESPONSIVE_REVIEW_2026-10-02.md) for
viewport measurements, interaction checks, screenshots and verification limits.

## 5b. Second review pass (2026-09-30)

- The page opens on the hero; the intro video is opt-in ("Watch
  introduction"). Portrait screens letterbox it and caption it.
- Pinned scene lengths (`--scene-h`, in vh): problem 170, profile 190, drives
  230, rounds 250, perspective 200, lifecycle 450 (§5c), final 140.
- Phones: vertical application timeline; one-row funnel; department bar chart
  (`.lp-campus-bars`) instead of the dot field; drive gallery limited to three
  captioned screens (`SHOT_NOTES` in `lifecycle-scene.tsx`); every screenshot
  has a "View the full screen" link; the menu is full-height and locks scroll.
- Chapter rail: 28px targets, the active chapter's label stays visible.

## 5c. Chapter 04 — the drive lifecycle as a horizontal story (2026-09-30)

`sections/lifecycle-scene.tsx`, classes `lc-*` (the older `.lp-stage*` /
`.lp-lifecycle-*` CSS is unused and can be deleted).

- **Desktop:** pinned for `--scene-h: 450` (~4.5 screens). The motion hook's
  `--p` drives `--t` (0 → 6) and the card track translates continuously with
  the scroll — nothing locks the wheel. Head: outlined 04 + "How it works"
  above the heading, `03 / 07` counter. Progress steps are buttons (done =
  tick, current = navy with gold ring, connector gold once reached, future
  steps full-contrast). Each card: number, who, title, one message, detail,
  Previous / Next (44px), and one 16:10 illustration. The next
  card peeks at the right. The last Next is "See how it all connects" →
  `#connected`. Off-stage cards are `inert`; a button move hands focus to the
  same button on the new card.
- **Content:** `LIFECYCLE` in `landing-content.ts` — `message` (the one
  sentence), `body`, `visual` (caption).
- **Visuals are illustrations, not screenshots** (owner request): the cropped
  screenshots were unreadable, so each stage has a product panel drawn in code
  in the Oxford language — `components/landing/stage-art.tsx`, styles `.art-*`.
  One panel per stage, composed around that stage's message (post once / setup
  and form / rule set and who matches / published and notified / verified
  application / rounds / placement recorded). All names and figures are
  illustrative and the caption says so. Sized in `em` off a container-width
  font size, so a panel scales as one picture. This is the one place the page
  departs from "real screenshots only".
- **Phones / reduced motion:** vertical numbered timeline; title + message;
  "See how it looks" expands the illustration and detail (one open at a time).

## 6. Known gaps

- Scroll holds, navbar hiding and the scroll-linked lifecycle track have not
  been watched running in a real browser by the implementer (see the testing
  note in §3); the owner should scroll through once.
- `npm run build` has not been run since these changes (see
  `owner-action-items.md`).
- The older `.lp-stage*` / `.lp-lifecycle-*` CSS is unused and can be deleted.

- Department-admin-only screens not pictured (above).
- The command center's KPI and chart overlays are illustrative figures over
  the real overview (which shows the test database's small numbers); both
  are labelled.
- Contact details in the toast are placeholders (`placement@college.edu`).
- Figures on the command center and eligibility scene are illustrative and
  labelled so on the page.
