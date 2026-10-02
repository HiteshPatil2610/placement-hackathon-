# Landing page responsive review — 2 October 2026

Scope: the active Next.js landing page at `http://localhost:3000/`. Reviewed in
the Codex in-app browser with an existing signed-in Department Admin session.
Changes are limited to landing components/styles and their documentation.
This review does not modify the authenticated sidebar implementation.

## Findings and fixes

| Finding | Implemented change |
| --- | --- |
| Tablet text was scaled down by the desktop unit's 0.8px floor | Raise the unit floor to 1px and use compact layout up to 980px |
| Landscape scenes were pinned to a 480px stage in a 390px window | Use ordinary document flow at heights up to 600px; align CSS and motion mode |
| Long dashboard CTA squeezed the menu control at 320px | Make the menu target non-shrinking and 44px; keep access actions in menu/hero up to 380px |
| Compact profile captions occupied the same grid cell | Stack captions; show the complete illustration and hide the sequence meter |
| Some explanatory text and department data faded during compact scrolling | Keep captions and department values readable in compact mode |
| Compact menu's background remained available to keyboard users | Make background regions inert, preserve focus cycling, and unlock before chapter focus/scroll |
| Navbar disappeared over dark chapters on compact screens | Keep compact navigation visible |
| Tablet screenshots were cropped like phone screenshots | Show whole screenshots from 640px upward in compact mode |
| Short-phone intro caption crowded playback controls | Hide the extra caption detail below 700px height; letterbox short landscape video |
| Small-phone footer wordmark was clipped horizontally | Fit the wordmark to compact width and enlarge footer link targets |
| Compact role cards could become faint after a hover | Keep both cards fully opaque in compact mode |
| Decorative role previews contained clipped keyboard links | Hide preview-only image links; retain the main product image links |

## Viewport checks

All listed sizes were checked through rendered DOM geometry. Representative
phone, tablet, landscape and desktop views were also inspected visually. This
is a responsive browser audit, not a claim that every pixel of every section
was visually inspected at every size.

| Viewport | Layout | Horizontal page overflow / clipped headings / broken loaded images |
| --- | --- | --- |
| 320 × 640 | Compact phone | None detected |
| 390 × 844 | Compact phone | None detected |
| 414 × 896 | Compact phone | None detected |
| 640 × 960 | Compact, useful columns | None detected |
| 768 × 1024 | Compact tablet | None detected |
| 844 × 390 | Compact landscape, no pinning | None detected |
| 900 × 700 | Compact tablet / small laptop | None detected |
| 980 × 768 | Last compact-width pixel | None detected |
| 981 × 768 | Desktop storytelling | None detected |
| 1024 × 768 | Desktop storytelling | None detected |
| 1280 × 800 | Desktop storytelling | None detected |
| 1366 × 768 | Desktop storytelling | None detected |
| 1366 × 500 | Short-window document flow | None detected |
| 1920 × 1080 | Large desktop storytelling | None detected |
| 2560 × 1440 | Large desktop storytelling | None detected |

Profile captions had no overlapping visible paragraph bounds in these checks.
Intentional decorative crops, hidden screen-reader content and off-stage
lifecycle cards are not counted as heading defects. The document scrollbar
uses space inside the viewport; a document width 10px below the emulated
viewport width is not horizontal overflow.

Raw measurements: [viewport-checks.json](landing-review-2026-10-02/viewport-checks.json).

## Interaction checks

- Menu opens, closes on Escape and outside pointer activation, and unlocks page scrolling.
- Forward Tab from the last menu link wraps to Close menu; Shift+Tab from Close menu wraps to the last link.
- Escape returns focus to Open menu, with background interactivity restored.
- Resizing an open compact menu to 1366px closes it, restores background interactivity and focuses the visible brand link.
- Product, Students, Placement Cell and How it works links update the chapter hash and focus its heading.
- Explore CampusHire focuses the profile heading and reaches the Students chapter.
- Landscape lifecycle detail controls expand/collapse and remain interactive after the mode change.
- Phone intro play/pause and Skip to site were exercised. Portrait and short-landscape video framing and playback-control bounds were checked.
- Small-phone footer, access cards, profile, discovery cards, department chart and institutional statistics were visually inspected.

## Project verification

The final full suite passed with **120 test files and 1,959 tests**. Lint,
TypeScript, production build and diff whitespace checks passed. The final
production build used an isolated temporary copy with separate build output,
preserving the active development server. That copy was removed after
verification. The initial suite had 118 files / 1,939 tests; the repository
continued receiving separate work during this review.

## Screenshots

- [Phone hero, 390 × 844](landing-review-2026-10-02/phone-390-hero.jpg)
- [Phone menu, 390 × 844](landing-review-2026-10-02/phone-390-menu.jpg)
- [Tablet profile, 768 × 1024](landing-review-2026-10-02/tablet-768-profile.jpg)
- [Landscape lifecycle, 844 × 390](landing-review-2026-10-02/landscape-844-lifecycle.jpg)
- [Desktop hero, 1366 × 768](landing-review-2026-10-02/desktop-1366-hero.jpg)

## Verification limits

No physical iPhone/Android device or Firefox/Safari engine was available in
this run. Software-keyboard behavior, physical safe-area insets, 200% zoom,
and a browser-emulated reduced-motion preference were not directly tested.
Reduced-motion CSS and dynamic preference handling were inspected in code.
The signed-out access variant was inspected in source rather than changing
the user's existing sign-in session. No dashboard workflows, account creation,
performance benchmark or production deployment was performed.
