# CampusHire — UI Design Language & Context

> **Source of Truth** for the CampusHire design system, UI architecture, and component library.
> Generated from `styles.css` and `motion.js`. All screens, components, and interactions must adhere strictly to these definitions.

---

## 1. Global Page Design Language & Core Foundation

### 1.1 Aesthetic Philosophy — Oxford design language
Since 2026-09-25 the whole app follows the **Oxford design system** (the same language as the sign-in / sign-up shell, §4.3; source: `context/Oxford Design System-handoff.zip`, never committed).
- **Frame:** a black chassis (sidebar + bezels) around an 18px-rounded white canvas with a faint gold inner hairline.
- **Grid:** the canvas background carries six faint vertical grid lines (`--grid-line` `#EDEDED`). **Page background only** — cards, tables and panels keep their own surfaces on top.
- **Elevation:** hairlines (`1px solid #E6E6E6`), not shadows. Only modals and the primary button's glow cast a shadow. No gradients except the primary button's top glow.
- **Brand colours:** **Oxford Blue** `#002147` for every action, active state and link; **gold** `#C39A67` only as a small accent (eyebrows, the brand dot, the scope-banner spine, unread dots, sidebar group labels). The old terracotta/orange is gone.
- **Hierarchy:** medium-weight (500) headlines with tight tracking (`-0.025em`), muted-grey metadata, pill-shaped controls.

---

### 1.2 Global Color Tokens (`:root`)

#### Surface & Text Hierarchy
| Token | Hex | Role & Application |
|---|---|---|
| `--surface-0` | `#FAFAFA` | Sunken fills: KPI / metric tiles, table header row, row hover, public page body |
| `--surface-1` | `#F2F2F2` | Hover fills, grey badges, progress tracks |
| `--surface-2` | `#FFFFFF` | Canvas, cards, modals, inputs |
| `--text-primary` | `#0F0F0F` | Headings, primary labels, main body text |
| `--text-secondary` | `#4A4A4A` | Body copy, form labels, navigation, metadata |
| `--text-muted` | `#8C8C8C` | Table headers, KPI labels, timestamps, hints |
| `--border` | `#E6E6E6` | Hairline for cards, tables, dividers, rows |
| `--border-strong` | `#D2D2D2` | Outline buttons, higher-emphasis dividers |
| `--field-border` | `#E2E2E2` | Input / select / textarea borders |
| `--grid-line` | `#EDEDED` | The canvas's vertical grid lines |

#### Oxford Blue (primary) & Gold (secondary)
| Token | Hex | Role & Application |
|---|---|---|
| `--accent` | `#002147` | Primary buttons, active nav / pills / tabs, links, gauge & progress fills |
| `--accent-hover` | `#012C5E` | Primary button hover |
| `--accent-dark` | `#001736` | Pressed / high-contrast navy text |
| `--accent-light` | `#EEF1F7` | Active tints, unread row tint, `badge-accent`, scope banner |
| `--accent-glow` | `84, 140, 214` (rgb) | Primary button's top glow and hover halo |
| `--focus-ring` | `0 0 0 3px rgba(0,33,71,.22)` | Field focus ring |
| `--gold` | `#C39A67` | Small accents only: brand dot, sidebar group labels, unread dots, activity dots, scope-banner spine |
| `--gold-dark` | `#8A6A35` | Gold text on white (eyebrows, `badge-gold`) — readable contrast |
| `--gold-light` | `#F7F1E7` | `badge-gold` background, text selection |

Legacy names keep working: all existing `var(--accent*)` uses turned navy automatically. Never re-introduce the old terracotta (`#D85A30`).

Aliases (names some components used without them ever being defined): `--surface-hover` = `--surface-0`, `--primary` = `--accent`, `--success` = `--green` = `--teal`. Prefer the real token names in new code.

#### Semantic Status Clusters
Status colors are strictly categorized into semantic pairs (soft background tint + strong foreground text):

| Semantic State | Background Token | Text Token | Typical Usage |
|---|---|---|---|
| **Success / Positive** | `--teal-light` (`#E1F5EE`) | `--teal` (`#0F6E56`) | Selected, verified, high readiness, active drive |
| **Warning / Attention** | `--amber-light` (`#FAEEDA`) | `--amber` (`#854F0B`) | Pending action, review required, medium readiness |
| **Danger / Critical** | `--red-light` (`#FCEBEB`) | `--red` (`#A32D2D`) | Rejected, overdue deadline, error, irreversible action |
| **Info / Progress** | `--purple-light` (`#EEEDFE`) | `--purple` (`#534AB7`) | In progress, applied state, informational callout |

---

### 1.3 Global Typography (Schibsted Grotesk)
All typography uses **Schibsted Grotesk** (400–700, normal + italic), loaded by `next/font` in `app/layout.tsx` as `--font-sans`; Tailwind's `font-sans` points at the same variable. Headings (`h1`–`h6`) default to weight `500` with `letter-spacing: -0.025em`.

| Level | Size | Weight | Line Height | Color | Usage |
|---|---|---|---|---|---|
| **Eyebrow (`.eyebrow`)** | `12px` italic | `400` | — | `--gold-dark` (`.eyebrow-muted`: `--text-muted`) | Small kicker above a page title ("Welcome back") |
| **Display / Page Title (`.page-title`)** | `28px` | `500`, tracking `-0.025em` | `1.15` | `--text-primary` | Top-level screen headings |
| **Section Title (`.section-title`)** | `18px` | `500`, tracking `-0.015em` | `1.3` | `--text-primary` | Card titles, group headers |
| **Card Header / Subhead** | `13–14px` | `500` / `600` | `1.4` | `--text-primary` | Sub-section labels, modal titles |
| **Body Copy** | `14px` | `400` (Regular) | `1.6` | `--text-primary` | Descriptive paragraphs, explanations |
| **UI & Form Text** | `13px` | `400` (Regular) | `1.4` | `--text-primary` | Input values, table body cells, nav links |
| **Form Labels** | `12px` | `500` (Medium) | `1.3` | `--text-secondary` | Input field labels, filter labels |
| **Table Column Headers** | `12px` | `500` (Medium) | `1.3` | `--text-muted` | Title case table headers on a `--surface-0` row |
| **Captions & Hints** | `11–12px` | `400` (Regular) | `1.4` | `--text-muted` | Input hints, timestamps, secondary meta |
| **Badges & Pills** | `11px` | `500` / `600` | `1.2` | Semantic token | Status badges, category tags |
| **KPI Metrics (`.kpi-value`)** | `30px` | `500`, tracking `-0.025em` | `1.15` | `--text-primary` | Metric counters, summary statistics |

---

### 1.4 Global Spacing & Layout Shells

#### Core Layout Shells
1. **Authenticated App Shell (Admin, Student, Super Admin) — "Chassis & Floating Screen"**
   - **Chassis:** `components/shared/app-shell.tsx`. Full-viewport `flex bg-black`; the sidebar and the bezels share one black background so they read as a single frame.
   - **Canvas (`.app-canvas`):** the page sits in a rounded (`18px`) white canvas with a faint gold inner hairline and the six-column Oxford grid background, inset `py-2.5 pr-2.5 pl-0` — bezels on top, right and bottom, none on the left where it meets the sidebar. The canvas scrolls internally (the grid stays put); the shell itself never scrolls. `.app-content` pads pages `32px 40px`.
   - **No header bar.** There is no topbar; notifications, settings, search and sign-out live in the sidebar.
   - **Sidebar (`components/shared/sidebar.tsx`)** has two states, remembered in `localStorage` (`campushire.sidebar.collapsed`):
     - *Dock* (`w-14`): brand button (opens the sidebar), then every nav section as a round icon button — same icons and order as the expanded view, groups split by a hairline, active page in an Oxford Blue circle, right-anchored tooltips (fixed-position so the scrolling dock can't clip them), gold unread dot on Notifications — and the user's initials (on navy) pinned to the bottom, opening an account menu (Settings, Log out).
     - *Expanded* (`w-[260px]`): glowing gold brand dot + search toggle + collapse; grouped nav as pills (`text-neutral-300`, `rounded-full`, 16px icons, hover `#141414`, active pill Oxford Blue with a light-blue inner hairline); group titles are italic gold eyebrows; unread count is a `badge-gold`; a bottom account card with avatar, name, role label and a Settings link. There is no "New …" primary-action button.
   - Page content keeps `--surface-*` tokens and hairline cards inside the white canvas.

2. **Public & Authentication Shell**
   - **Navbar:** Sticky topbar, `padding: 16px 40px`, `--surface-2` background, brand mark + nav links + CTA.
   - **Auth Container:** Centered single-column layout (`max-width: 380px; margin: 60px auto`).
   - **Auth Card:** `--surface-2` background, `0.5px solid var(--border)`, `border-radius: 12px`, `padding: 32px`.

#### Standard Dimensions & Radii
- **Hairline Borders:** `1px solid var(--border)` everywhere (no `0.5px` left in `globals.css`; dropzone: `1.5px dashed`). Sunken containers (`.panel`, `.kpi-card`, `.dash-stat-card`, locked sections) use `--surface-0` and hold white inner cards.
- **Headings set inline** (`style={{ fontSize, fontWeight }}`) use weight `500` and `letterSpacing: '-0.02em'`, never 600/700.
- **Corner Radii Scale (Oxford):**
  - `999px` (`--radius-pill`): Buttons, badges, filter pills, sidebar links, progress bars.
  - `8px` (`--radius`): Input fields, scope banner, small tiles.
  - `10px` (`--radius-md`): Attention items, company avatars.
  - `14px` (`--radius-xl`): Cards, tables, KPI / metric tiles, drive & feature cards.
  - `18px` (`--radius-shell`): App canvas, modal dialogs.
  - `50%`: Circular avatars, dock icons, dots, toggle knobs.

---

### 1.5 Iconography System
- **Library:** Tabler Icons (Stroke-based, consistent `1.5px` - `2px` stroke weight).
- **Sizes:**
  - `14px`: Inline metric icons, alert icons.
  - `16px`: Sidebar navigation icons (`.ic` fixed width), button icons, feature tiles.
  - `18px`: Topbar action icons (notifications, search).
  - `20–24px`: Primary empty state / modal headers.
- **Rule:** Stroke icons only. Never mix filled, two-tone, or 3D icons.

---

## 2. Student-Facing Component System

> **Design Personality:** Encouraging, warm, clear, with subtle spring/bounce easing (`EASE_STUDENT`) to make milestones feel rewarding.

### 2.1 Placement Drive Card (`.drive-card`)
- **Structure:** Standalone elevated card showing company drive info, eligibility, package, and application state.
- **Style:**
  - Background: `--surface-2` (pure white)
  - Border: `0.5px solid var(--border)`
  - Radius: `14px`
  - Padding: `18px`
- **Internal Elements:**
  - Company Avatar: `44×44px`, `10px` radius, centered logo or company initials on `--surface-1`.
  - Role Title: `15px`, `font-weight: 600`, `--text-primary`.
  - Company & CTC: `13px`, `--text-secondary` with package highlighted in `--text-primary`.
  - Status Badge: Top-right aligned semantic badge (e.g., `.status-progress`, `.status-applied`).
  - Application Stepper: Horizontal mini progress indicator showing drive rounds (Aptitude → Tech Interview → HR → Offer).
- **Interactions:**
  - Hover: Subtle border contrast increase, instant cursor pointer.
  - Entrance: `CampusMotion.fadeInUp` with `EASE_STUDENT` (`cubic-bezier(0.34, 1.56, 0.64, 1)`), staggered by `100ms`.

### 2.2 Readiness Circular Gauge (`.gauge`, `.gauge-inner`)
- **Structure:** Large circular radial score meter for readiness indices.
- **Style:**
  - Outer Ring (`.gauge`): `140×140px`, circular (`50%` radius), conic gradient background:
    `conic-gradient(var(--accent) calc(var(--pct, 70) * 1%), var(--border) 0)`
  - Inner Cutout (`.gauge-inner`): `104×104px`, circular, background `--surface-2`, centered.
  - Center Text: `24px` bold percentage (`600` weight) + `11px` `--text-muted` caption ("Readiness Index").
- **Motion:** Animated fill on page enter paired with a numeric count-up from `0%` to target value over `800ms`.

### 2.3 Student Metric & Progress Cards (`.metric-card`)
- **Structure:** Recessed quick-stats block for individual skills or profile completion.
- **Style:**
  - Background: `--surface-1` (warm recessed beige)
  - Border: None
  - Radius: `12px`
  - Padding: `14px 16px`
- **Progress Track (`.progress-track`):** Height `6px`, background `--border`, `3px` radius, overflow hidden.
- **Progress Fill (`.progress-fill`):** Height `100%`, smooth semantic fill (Terracotta for profile, Teal for readiness, Amber for resume score).
- **Motion:** `CampusMotion.riseIn` from `0%` to designated width on load.

### 2.4 Readiness Trend Bar Chart (`.trend-chart`)
- **Structure:** Historical readiness performance over sequential mock tests.
- **Style:**
  - Container: Flex align-end, `gap: 10px`, `height: 110px`, `padding-top: 10px`.
  - Background Pillar (`.trend-bar`): Flex 1, background `--border`, `height: 90px`, `radius: 4px 4px 0 0`.
  - Active Fill (`.trend-bar-fill`): Width `100%`, background `--accent`, `radius: 4px 4px 0 0`.
  - Label (`.trend-label`): `10px`, `--text-muted`, centered below each bar.
- **Motion:** Staggered vertical rise animation (`riseIn(bars, 'height')`).

### 2.5 Multi-Stage Application Stepper (`.stepper`)
- **Structure:** Interactive or visual stage tracker for recruitment rounds.
- **Style:**
  - Step Dot (`.step-dot2`): `20×20px` circle, `10px` bold number, `#fff` text.
    - Default/Upcoming: Background `--border-strong`.
    - Current Active: Background `--accent`, surrounded by `box-shadow: 0 0 0 3px var(--accent-light)`.
    - Completed: Background `--teal` (`#0F6E56`) with check icon.
  - Connector Line (`.step-line2`): `2px` height, background `--border-strong` (or `--teal` when completed).
  - Step Label: `9px`, `--text-secondary`, `margin-top: 6px`.

### 2.6 Student Profile Tabbed Navigation (`.profile-layout`)
- **Structure:** Split layout with sticky side-tab switcher on the left and full section forms on the right.
- **Style:**
  - Grid: `190px 1fr`, `gap: 24px`, top-aligned.
  - Tab Button (`.profile-tab`): `padding: 9px 12px`, `font-size: 13px`, `--text-secondary`, `border-radius: 8px`.
  - Tab Hover: Background `--surface-1`.
  - Tab Active: Background `--accent-light`, text `--accent-dark`, `font-weight: 500`.

---

## 3. Admin & Super-Admin Component System

> **Design Personality:** Data-dense, high-efficiency, crisp, with snappy ease-out transitions (`EASE_ADMIN`) optimized for rapid scanning and bulk management.

### 3.1 Data Tables (`table`, `th`, `td`)
- **Structure:** Full-width responsive tabular views for student lists, drive registrations, user accounts, and audit trails.
- **Style:**
  - Container: `--surface-2` (white), `1px solid var(--border)`, `border-radius: 14px`, overflow hidden.
  - Table: `width: 100%`, `border-collapse: collapse`, `font-size: 13px`.
  - Header Row (`th`): `padding: 11px 10px`, background `--surface-0`, `--text-muted`, `font-weight: 500`, `font-size: 12px`, text-align left, baseline `1px solid var(--border)`.
  - Data Cells (`td`): `padding: 11px 10px`, `--text-primary`, border-bottom `1px solid var(--border)`, vertical-align middle. Last row has no bottom border.
  - Row Hover: Background tint `--surface-0` for immediate row tracking.
  - Action Links (`.row-actions a`): `13px`, `--text-secondary`, inline icons, hover color `--accent`.

### 3.2 Admin KPI Summary Tiles (`.kpi-card`)
- **Structure:** Top-of-dashboard performance summary cards (total placed, active drives, batch average readiness).
- **Style:**
  - Background: `--surface-0` (sunken `#FAFAFA`, the Oxford stat card)
  - Border: `1px solid var(--border)` (keeps it legible over the canvas grid)
  - Radius: `14px`
  - Padding: `16px 18px`
  - Metric Value: `30px`, `font-weight: 500`, tracking `-0.025em`, `--text-primary`.
  - Label: `12px`, `--text-muted`, `font-weight: 400`.
  - Trend Badge: Sub-metric in green/red font indicating month-over-month delta.
- **Motion:** `CampusMotion.scaleIn` (`scale(0.85) → 1`, `opacity 0 → 1`) + animated `countUp` on the numeric value.

### 3.3 Attention & Urgent Action Items (`.attn-item`)
- **Structure:** Highlighted actionable alert rows on the operator home screen (pending approvals, unplaced student threshold warnings).
- **Style:**
  - Container: Flex layout, `gap: 10px`, `padding: 10px 12px`, `border-radius: 8px`, `border: 0.5px solid var(--border)`.
  - Icon Tile (`.attn-icon`): `28×28px`, `border-radius: 7px`, flex centered.
    - Urgent: Background `--red-light`, icon `--red`.
    - Pending: Background `--amber-light`, icon `--amber`.
    - Informational: Background `--surface-1`, icon `--text-secondary`.
  - Content: `12px` title (`font-weight: 500`) with `11px` `--text-muted` helper.

### 3.4 Activity Feed & Audit Streams (`.activity-item`)
- **Structure:** Chronological timeline rows of system actions and student updates.
- **Style:**
  - Row: Flex layout, `gap: 10px`, `padding: 9px 0`, border-bottom `0.5px solid var(--border)`, `font-size: 12px`.
  - Timeline Dot (`.activity-dot`): `6×6px` circle, background `--accent`, top-aligned (`margin-top: 6px`).
  - Timestamp: Right-aligned or secondary caption in `11px`, `--text-muted`.

### 3.5 Drag & Drop File Upload (`.dropzone`)
- **Structure:** Bulk student/drive data import zone.
- **Style:**
  - Background: `--surface-0` (soft parchment)
  - Border: `1.5px dashed var(--border-strong)`
  - Radius: `12px`
  - Padding: `32px`
  - Alignment: Centered icon, `13px` primary prompt, `11px` `--text-muted` file constraint caption (.xlsx, .csv up to 10MB).
  - Hover: Border color shifts to `--accent` with background `--accent-light`.

### 3.6 Toggle Switches & Setting Rows (`.pref-row`, `.toggle-switch`)
- **Structure:** System and privacy preference controls.
- **Style:**
  - Row (`.pref-row`): Flex layout, `justify-content: space-between`, `align-items: center`, `padding: 12px 0`, border-bottom `0.5px solid var(--border)`.
  - Switch Track (`.toggle-switch`): `38×22px`, `border-radius: 12px`, background `--border-strong`, position relative, cursor pointer.
  - Active Track (`.toggle-switch.on`): Background `--accent`.
  - Knob (`.toggle-switch .knob`): `18×18px` circle, `#FFFFFF`, position absolute, `top: 2px; left: 2px; transition: left 0.15s ease`.
  - Active Knob (`.toggle-switch.on .knob`): `left: 18px`.

### 3.7 Danger Zone Panels (`.danger-zone`)
- **Structure:** Visual isolation box for irreversible operations (purge logs, delete department, reset credentials).
- **Style:**
  - Background: `--red-light` (`#FCEBEB`)
  - Border: `0.5px solid var(--red)` (`#A32D2D`)
  - Radius: `12px`
  - Padding: `16px`
  - Action Button: `.btn` with destructive red styling.

---

### 3.8 Drive Management dashboard & configuration workspace (`.drv-*`)

The department admin's drive screens (`features/drives/components/dashboard/`,
`features/drives/components/workspace/`), styled by the `drv-*` section at the
end of `app/globals.css`:

- `.drv-kpis` / `.drv-kpi` — five KPI links; `aria-current="true"` marks the
  filter in use; `.drv-kpi-attention` (amber) for Needs Action when non-zero.
  No lift on hover (no motion on signed-in screens) — border and background only.
- `.drv-tabs` / `.drv-tab` — status tabs with `(count)`; baseline is an inset
  shadow so the tab row can scroll horizontally without a stray scrollbar.
- `.drv-status` — status pill, always icon + words (`DriveStatusPill`); tones
  `-attention`, `-draft`, `-ready`, `-live`, `-muted`, `-danger`.
- `.drv-source-central` (navy) / `.drv-source-department` (gold) — source badge.
- `.drv-progress` — 64px bar + "n/7 steps", with `role="progressbar"`.
- `.drv-table` inside `.drv-table-scroll` — the table scrolls sideways on
  narrow screens instead of turning into cards.
- `.drv-menu` — the ⋯ menu (`role="menu"`, arrow keys, Escape).
- `.drv-ws-grid` — workspace: 250px sticky `.drv-stepper` + main column;
  stacks under 960px. `.drv-step` states: `-done` (✓), `-issue` (!),
  `-blocked` (lock), `aria-current="step"`.
- `.drv-stepbar` — sticky save bar; `.drv-save-state` never says "Saved"
  before the server answers.
- `.drv-verdict` (`-ready` / `-blocked`) and `.drv-checklist` — the publish
  readiness checklist.

## 4. Public & Authentication Component System

### 4.1 Auth Card & Form Container
- **Style:**
  - Container: `max-width: 380px`, `margin: 60px auto`.
  - Card: Background `--surface-2` (white), `border: 0.5px solid var(--border)`, `border-radius: 12px`, `padding: 32px`.
  - Brand Mark: `18×18px` square terracotta dot (`5px` radius) paired with `18px` bold title.
  - Footer Link: Centered `12px` navigation hint ("Don't have an account? Sign up").

### 4.2 OTP Verification Digit Grid (`.otp-boxes`)
- **Style:**
  - Container: Flex centered, `gap: 10px`, `margin: 20px 0`.
  - Digit Input (`.otp-box`): `44×52px`, `border: 0.5px solid var(--border-strong)`, `border-radius: 8px`, `font-size: 18px`, `font-weight: 600`, text-align center, background `--surface-2`.
  - Focus: Immediate browser outline / high-contrast border.

### 4.3 Oxford Auth Shell (Sign In / Sign Up only)

> **Scope:** `/sign-in` and `/sign-up` only. This is a deliberate second
> visual language, not a replacement for §1–3's terracotta/parchment system —
> confirmed with the user when it was introduced. It never bleeds into the
> rest of the app because every rule is scoped under `.auth-shell`
> (`components/auth/auth-shell.css`). `/accept-invitation` keeps the app theme.

- **Structure:** `app/(auth)/(split)/layout.tsx` renders
  `components/auth/auth-shell.tsx`, which stays mounted across `/sign-in` ↔
  `/sign-up` (the pages only set metadata), so switching animates instead of
  reloading. Full-viewport black page with a faint 48px grid; 2px bezel
  (`#0A0A0A`, gold hairline) with a slow gold conic light sweep (8s loop);
  white card (20px radius) with a 6-column hairline grid; two form panels and
  a navy→gold gradient tile covering the other half.
- **Motion:** the tile and both form panels slide 800ms
  `cubic-bezier(.65,0,.35,1)`; the forms swap opacity at 340ms while covered by
  the tile; the tile copy staggers out (0/40/80ms) and back in
  (470/560/650ms). `prefers-reduced-motion` disables the slide and sweep.
- **Auth logic stays Clerk's.** Each panel renders Clerk's own
  `<SignIn>`/`<SignUp>` with `routing="hash"`; the outgoing form unmounts
  after the 900ms slide so the two never share the URL hash mid-flow (email
  code, reset password). Clerk still owns credentials, OAuth, OTP and session
  — see `architecture.md`'s "session and identity always come from Clerk"
  invariant. Switching keeps `?redirect_url`.
- **Clerk styling:** via Clerk's stable `cl-*` classes in `auth-shell.css`
  (not `appearance`). Google button = black pill with gold glow; submit =
  Oxford-blue pill with light-blue glow (52px, 999px radius); hover slides the
  glow down and lifts the button 2px. Inputs = 8px radius, `#E2E2E2` border,
  blue focus ring. Labels are visually hidden (placeholders shown);
  "Forgotten password?" sits centred under the password field. Clerk's header
  is hidden on the first step only (the shell supplies the heading); later
  steps keep Clerk's heading and hide the shell's. Wording overrides are in
  `ClerkProvider localization` (`app/layout.tsx`).
- **Local palette** (`--ox-*` custom properties on `.auth-shell`, not the
  app-wide tokens): Oxford blue `#002147` / hover `#012C5E`, gold `#C39A67`,
  ink `#0F0F0F`, bezel `#0A0A0A`, white card, neutrals `#E6E6E6`–`#8C8C8C`.
  Headings set their colour explicitly because the global h1–h6 rule beats
  inheritance.
- **Text contrast (2026-09-30):** muted `#6B6B6B`, faint `#757575`, eyebrow
  gold `#8A6A35` — all AA on white.
- **Loading:** a shimmering skeleton at the form's final height (`.auth-skeleton`)
  shows until Clerk's card mounts; CSS swaps them on `.cl-card`.
- **Fields:** inputs are at least 50px tall (Clerk's max-height is overridden);
  Clerk's hidden password-manager row on the first step is clipped and
  `visibility: hidden` so it can never sit over the email field.
- **Font:** Schibsted Grotesk via `next/font` (`--font-auth`), auth routes only.
- **Tile CTA:** white pill button (min 220×52px), navy 600 text, switching to
  the other auth route.
- **Responsive:** at `900px` and below the tile is hidden, a single form goes
  full width, and Clerk's footer link ("Don't have an account? Sign up")
  switches between the two routes.

### 4.4 Public Landing Page (guided tour, 2026-09-29; revised 2026-09-30)
Full reference: `context/landing-page.md`. Design rules it adds:
- **Scope:** every style lives in `components/landing/landing.css` under `.lp`
  (the old `.landing-*` rules in `globals.css` are gone). Oxford tokens only.
- **Viewport-scaled sizing:** no fixed pixel lengths. Every size is
  `calc(N * var(--u))`, where `--u: clamp(0.8px, 100vw / 1440, 2px)` — 1px on
  a 1440px screen, larger on wider ones — so containers, type, spacing and
  panels grow with the screen instead of leaving empty sides. Hairlines
  (≤2px) stay fixed. Phones (≤760px) reset `--u` to 1px. Shared `.btn`,
  `.brand-mark`, `.icon-tile` are rescaled inside `.lp`; icons are `1.15em`.
- **Product imagery:** real screenshots (retouched to show presentable data),
  shown in the **Oxford chassis** (`ProductShot`, `.ox-shot`): `#0A0A0A` bezel,
  22px radius, inset gold hairline `rgba(var(--gold-rgb), .28)`, 30px route
  bar, 16px-rounded white canvas. Anything drawn in HTML over a screenshot is
  an illustration and is labelled (`.lp-caption`, `.lp-illustrative`). Phones
  crop each shot to the page's working area and add a "View the full screen"
  link.
- **Stage illustrations** (`stage-art.tsx`, `.art-*`): where a screenshot
  cannot make its point at card size (the drive lifecycle), the visual is a
  product panel drawn in code from the same tokens — white panel, 1px
  `--border`, gold inner hairline, navy actions, teal "done", gold highlights,
  `.art-chip` pills, `.art-tile` initials, `.art-field` inputs — on a
  `--surface-0` frame with faint gold and navy washes. Sized in `em` off a
  container-width font size (`2.55cqw`), so it scales as one picture. Captioned
  "illustrative"; described to assistive tech by one `aria-label`.
- **Chapter mark:** a small outlined gold numeral + label in the flow above
  the heading — never behind it; hidden ≤980px.
- **Text contrast:** `.lp` sets `--text-muted: #6b6b6b` (AA on white; the
  app-wide `#8C8C8C` is not). Inactive step captions are 0.78 opacity, never
  faded to near-white. Minimum 12.5px for labels that carry information.
- **Backdrop** (`landing-background.tsx`): white + the six-column grid, a
  dot matrix fading from the centre, three very light washes (navy `0.11`,
  gold `0.2`, light blue `0.14` alpha) that drift and move per chapter, two
  gold beams on grid lines 1 and 5 tracking scroll progress, 5% paper grain.
  Landing only; static under reduced motion.
- **Floating UI cards** over screenshots: white, 1px `--border`, 14px radius,
  `--shadow-card` (the one place shadows carry depth); navy for actions, teal
  for done, gold for the final/"placed" state and ordinals.
- **Dark chapters** (perspective shift, everything-connected, footer): `--ink-900`,
  `--ink-800` pills, `--border-inverse` hairlines, gold connectors.
- **Motion:** landing only (never signed-in screens). Pinned scenes driven by
  `--p`/`data-step`; arrival sequences off `.is-in`, three of them holding the
  page until they finish (`useSequenceHold`); transform/opacity only; static
  stacked layout under reduced motion and ≤760px.
- **Compact navigation (≤980px):** menu button (40px circle) opening a
  full-height white panel under the header; page scroll locked while open.
- **Icon tile** (`.icon-tile`, still in `globals.css`): 34×34px, 8px radius,
  `--accent-light` / `--teal-light` / `--amber-light` variants — used on the
  role cards.

---

## 5. Universal Micro-Components & Interaction Elements

### 5.1 Buttons (`.btn`)
All buttons are Oxford pills: `display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 999px; padding: 9px 18px; font-size: 13px; font-weight: 500; border: 1px solid transparent`. Transitions `220ms`; press = `transform: scale(.985)`; disabled = `opacity .55`.

| Variant | Class | Background | Text Color | Border | Hover State |
|---|---|---|---|---|---|
| **Primary** | `.btn.btn-primary` | `--accent` (`#002147`) + soft top radial glow (`--accent-glow`), small navy drop shadow | `#FFFFFF` | `rgba(glow,.45)` | `--accent-hover`, brighter border, blue halo shadow |
| **Outline / Secondary** | `.btn.btn-outline` | `--surface-2` | `--text-primary` | `1px solid var(--border-strong)` | Border and text turn `--accent` |
| **Ghost** | `.btn.btn-ghost` | transparent | `--text-secondary` | none | Background `--surface-1`, text `--text-primary` |
| **Danger** | `.btn.btn-danger` | `--red` | `#FFFFFF` | none | `#831f1f` |
| **Small** | `.btn.btn-sm` | Contextual | Contextual | Contextual | `padding: 6px 13px; font-size: 12px` |

### 5.2 Status Badges & Filter Pills
- **Standard Badges (`.badge-*`):** pills — `padding: 2px 10px`, `border-radius: 999px`, `font-size: 11px`, `font-weight: 500`.
  - `.badge-green` / `.badge-teal`: Background `--teal-light`, text `--teal`.
  - `.badge-amber`: Background `--amber-light`, text `--amber`.
  - `.badge-red`: Background `--red-light`, text `--red`.
  - `.badge-accent`: Background `--accent-light`, text `--accent` (navy).
  - `.badge-gold`: Background `--gold-light`, text `--gold-dark` (use sparingly — highlights, counts on black).
- **Drive Status Badges (`.drive-status-badge`):** `padding: 4px 12px`, `border-radius: 999px`, `font-size: 11px`, `font-weight: 600`.
- **Filter Pills (`.filter-pill`):** `padding: 6px 14px`, `border-radius: 999px`, `font-size: 12px`, `border: 1px solid var(--border)`, background `--surface-2`; hover darkens border and text.
  - Active Filter Pill (`.filter-pill.active`): Background `--accent`, text `#FFFFFF`, border-color `--accent`.

### 5.3 Form Inputs & Fields (`.field`)
- **Field Group (`.field`):** `margin-bottom: 16px`.
- **Label:** `12px`, `font-weight: 500`, `--text-secondary`, `margin-bottom: 6px`, `display: block`.
- **Input / Select / Textarea:** `width: 100%`, `padding: 10px 12px`, `border: 1px solid var(--field-border)`, `border-radius: 8px`, `font-size: 13px`, background `--surface-2`, `--text-primary`; placeholder `#A6A6A6`. Focus: border `--accent` + `--focus-ring`.
- **Keyboard focus (everything else):** global `:focus-visible` outline `2px solid rgba(0,33,71,.45)`, offset `2px`.
- **Field Row (`.field-row`):** Grid 2-column layout (`grid-template-columns: 1fr 1fr; gap: 14px`).
- **Tag Input (`.tag-input`):** Flex wrap, `gap: 6px`, `padding: 8px`, `border: 0.5px solid var(--border-strong)`, `border-radius: 8px`.
  - Tag Chip (`.tag`): Background `--surface-1`, `padding: 3px 10px`, `border-radius: 8px`, `12px` font with remove handle `i`.

---

## 6. Motion, Animation & Interaction Specs

### 6.1 Easing Curves & Engine
All motion is driven by `motion.js` utilizing native Web Animations API (`Element.animate()`) with zero external dependencies.

| Engine Token | Bezier Definition | Applied Context |
|---|---|---|
| `EASE_ADMIN` | `cubic-bezier(0.22, 1, 0.36, 1)` | Admin & Super Admin: snappy ease-out, zero bounce |
| `EASE_STUDENT` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Student surfaces: slight spring overshoot for celebration |

### 6.2 Animation Primitives (`CampusMotion`)
1. **`fadeInUp(elements, options)`**
   - Keyframes: `opacity: 0, translateY(16px)` → `opacity: 1, translateY(0)`.
   - Duration: `450ms` default (stagger: `80–100ms`).
   - Use: Drive cards, metric tiles, activity feed items.
2. **`scaleIn(elements, options)`**
   - Keyframes: `opacity: 0, scale(0.85)` → `opacity: 1, scale(1)`.
   - Duration: `450ms` (stagger: `70ms`).
   - Use: Top-level summary KPI tiles.
3. **`riseIn(elements, axis, options)`**
   - Keyframes: Reads inline style → animates from `0%` to target `width` or `height`.
   - Duration: `700ms` (stagger: `40–70ms`).
   - Use: Horizontal progress bars (`axis: 'width'`), vertical trend bars (`axis: 'height'`).
4. **`countUp(element, targetValue, options)`**
   - Easing: Hand-rolled ease-out cubic over `700–900ms`.
   - Use: Animated numeric counters on page load.
5. **`pulse(element)`**
   - Keyframes: `scale(1)` → `scale(1.025)` → `scale(1)` over `400ms`.
   - Use: Programmatic feedback on live real-time data updates.

### 6.3 Accessibility & Reduced Motion
Every motion trigger verifies `window.matchMedia('(prefers-reduced-motion: reduce)').matches`. When enabled:
- Animations are skipped completely.
- Final states and numeric targets render instantaneously without layout shifting.

---

## 7. Interactive State Matrix (Hover, Focus, Active)

| Component | Default State | Hover State | Focus / Active State |
|---|---|---|---|
| **Primary Button** | Navy pill with top glow, text `#fff` | `--accent-hover` + blue halo | Press: `scale(.985)`; focus outline navy |
| **Outline Button** | `--surface-2`, border `--border-strong` | Border + text `--accent` | Press: `scale(.985)` |
| **Sidebar Link (`.sidebar-link`, light surfaces)** | Transparent pill, text `--text-secondary` | Background `--surface-1` | `.active`: bg `--accent-light`, text `--accent`, font `500` |
| **App sidebar (black)** | Pill, text `neutral-300` | Background `#141414` | Active: Oxford Blue pill, white text |
| **Navbar Link** | Text `--text-secondary` | Text `--text-primary` | Link underline or bold state |
| **Table Row** | Background `transparent` | Background `--surface-0` | Row select checkbox highlight |
| **Profile Tab** | Transparent, text `--text-secondary` | Background `--surface-1` | `.active`: bg `--accent-light`, text `--accent-dark`, font `500` |
| **Input Field** | Border `--field-border`, bg `--surface-2` | — | Border `--accent` + `--focus-ring` |
| **Toggle Switch** | Background `--border-strong` | Cursor pointer | `.on`: background `--accent` |
| **Filter Pill** | Background `--surface-2`, border `--border` | Border `--border-strong`, text `--text-primary` | `.active`: bg `--accent`, text `#fff` |

---

## 8. Integration-Added React Components (FE-01 through FE-09)

> **Context:** These components were built during the 9-unit frontend integration (FE-01 through FE-09) to replace temp frontend components with real Next.js implementations. All follow the CSS class system defined in this document.

### 8.1 DatePicker (`components/ui/DatePicker.tsx`)
- **Purpose:** Date selection input for filters and forms (audit log date ranges, drive deadlines).
- **Props:**
  - `value: Date | null` — Currently selected date.
  - `onChange: (date: Date | null) => void` — Callback when date changes.
  - `placeholder?: string` — Optional placeholder text (default: "Select date").
  - `disabled?: boolean` — Disable interaction.
- **Style:**
  - A custom calendar popover (`.dp-*`), not the browser's native input; for a `"YYYY-MM-DD"` string value use `DateField` (§8.1a).
  - Wrapped in `.field` CSS class for consistent form styling.
  - Border: `0.5px solid var(--border-strong)`, radius `8px`, padding `10px 12px`.
- **Integration:** Used in audit log filters, drive posting forms, and report date ranges.

### 8.1a DateField, TimePicker & DateTimePicker (`components/ui/date-field.tsx`, `time-picker.tsx`, `date-time-picker.tsx`)
- **Rule:** no screen uses the browser's native `<input type="date">`, `type="time"` or `type="datetime-local"`. Use `DateField` (a day), `TimePicker` (a time) or `DateTimePicker` (both) so every picker looks the same in every browser. `components/ui/__tests__/time-pickers.test.tsx` fails if a native one appears in `app/`, `features/` or `components/`.
- **Purpose:** design-system replacements for those native inputs (added 2026-09-29; now used on every date, time and date-time field — drive logistics, settings seasons, filters, announcements, promotions, pipeline stages, deadline extension, placements).
- **DateField** is the DatePicker (§8.1) with the native date input's value: `"YYYY-MM-DD"` or `""`, `min` / `max` as days. Read and written through local date parts, never `toISOString()`.
- **Shared props (all three):** `value` + `onChange` (controlled), or `defaultValue` + `name` (a plain `<form>`, e.g. a server-rendered GET filter; a hidden input carries the value); `id` for a `<label htmlFor>`; `aria-label` (announced with the current value); `placeholder`; `disabled`; `size="sm"` (`.dp-trigger-sm`, 5px 8px, 12px text) for filter bars and dense editors.
- **Popover behaviour:** `components/ui/picker-hooks.ts` — `useDismiss` (outside click / Escape), `useAlignRight`, `useControllableValue`. The DatePicker uses the same hooks and now has chevron month arrows.
- **Values:** identical to the native inputs — `TimePicker` takes and gives `"HH:MM"` (24-hour) or `""`; `DateTimePicker` takes and gives `"YYYY-MM-DDTHH:MM"` or `""`, a wall-clock value with no zone (the drive forms read it as India time).
- **Trigger:** the DatePicker's `.dp-trigger` — shows "8:30 AM" / "Tue, 6 Oct 2026 · 3:00 PM", a muted Clock / CalendarClock icon that turns navy when open, placeholder in `--text-muted`. It is a `<button aria-haspopup="dialog">`, so a `<label htmlFor>` still points at it.
- **Panel:** `.dp-panel` (hairline, `--radius-lg`, the one modal-style shadow). Opens leftwards (`.dp-align-right`) when it would pass the window's right edge; closes on outside click or Escape.
  - Time: three columns (`.tp-col`, `--surface-0` wells with a hairline) — Hour 1–12, Min in 5-minute steps (an off-step saved minute is kept), AM / PM as stacked outline pills. Selected cell: `--accent` fill, white text. Selected cells are scrolled into view instantly (no animation). Optional preset pills (`.tp-preset`) for common times.
  - Date & time: `.dtp-panel` — the DatePicker's calendar (`.dp-day`, fixed 32px cells) left, a `.dtp-time` column right with a hairline divider; stacked under 600px, panel `min(320px, 100vw − 32px)`.
  - Footer: red "Clear" left; "Today" (date & time only, `--accent-light`) and a navy pill "Done" (`.dp-done-btn`) right.
- **Helpers exported from `time-picker.tsx`:** `TimeColumns`, `parseHHMM`, `formatHHMM`.

### 8.2 UrlField (`components/ui/UrlField.tsx`)
- **Purpose:** URL input with validation and external link indicator.
- **Props:**
  - `value: string` — Current URL value.
  - `onChange: (value: string) => void` — Callback when URL changes.
  - `placeholder?: string` — Optional placeholder text.
  - `label?: string` — Optional field label.
  - `error?: string` — Validation error message to display.
- **Style:**
  - Input field follows `.field` styling with `type="url"`.
  - External link icon (Tabler Icons `IconExternalLink`, `14px`) appears when valid URL entered.
  - Error state: border color `--red`, error text `11px`, `--red`.
- **Integration:** Used in student profile forms (LinkedIn, portfolio URLs).

### 8.3 TagInput (`components/ui/TagInput.tsx`)
- **Purpose:** Multi-value input for skills, tags, and categorization.
- **Props:**
  - `value: string[]` — Array of current tags.
  - `onChange: (tags: string[]) => void` — Callback when tags change.
  - `placeholder?: string` — Placeholder text for empty state.
  - `label?: string` — Optional field label.
- **Style:**
  - Container (`.tag-input`): Flex wrap, `gap: 6px`, `padding: 8px`, border `0.5px solid var(--border-strong)`, radius `8px`.
  - Tag Chip (`.tag`): Background `--surface-1`, `padding: 3px 10px`, `border-radius: 8px`, `font-size: 12px`.
  - Remove Button: Tabler Icons `IconX` (`10px`), cursor pointer, color `--text-muted`, hover `--red`.
- **Integration:** Used in student profile (skills, certifications), drive posting (required skills).

### 8.4 ProgressBar (`components/ui/ProgressBar.tsx`)
- **Purpose:** Linear progress indicator for profile completion, readiness scores, and task tracking.
- **Props:**
  - `value: number` — Progress percentage (0–100).
  - `variant?: 'primary' | 'success' | 'warning' | 'danger'` — Color theme.
  - `showLabel?: boolean` — Display percentage text inside bar.
  - `height?: number` — Custom height in pixels (default: `6px`).
- **Style:**
  - Track (`.progress-track`): Background `--border`, height `6px`, `border-radius: 3px`, overflow hidden.
  - Fill (`.progress-fill`): Height `100%`, width `${value}%`, transition `width 0.3s ease`.
  - Variants:
    - `primary`: Background `--accent` (Oxford Blue).
    - `success`: Background `--teal`.
    - `warning`: Background `--amber`.
    - `danger`: Background `--red`.
- **Motion:** Animated from `0%` to target width on mount using `CampusMotion.riseIn`.
- **Integration:** Used in student dashboard (profile completion), readiness dashboard (skill scores).

### 8.5 Pagination (`components/ui/Pagination.tsx`)
- **Purpose:** Table pagination controls with page size selector.
- **Props:**
  - `page: number` — Current page (1-indexed).
  - `pageSize: number` — Items per page.
  - `totalCount: number` — Total items across all pages.
  - `onPageChange: (page: number) => void` — Callback when page changes.
  - `onPageSizeChange?: (pageSize: number) => void` — Optional callback for page size change.
- **Style:**
  - Container: Flex layout, `justify-content: space-between`, `align-items: center`, `padding: 12px 16px`, border-top `0.5px solid var(--border)`.
  - Page Info: `12px`, `--text-secondary` (e.g., "Showing 1-10 of 42").
  - Page Buttons: `.btn.btn-sm.btn-outline` styling, disabled state with `opacity: 0.5`.
  - Page Size Select: `<select>` with `.field` styling, options: 10, 25, 50, 100.
- **Integration:** Used in all data tables (student roster, drive applications, audit log, notifications).

### 8.6 StatusBadge (`components/ui/StatusBadge.tsx`)
- **Purpose:** Semantic status pill with consistent color coding across the app.
- **Props:**
  - `variant: 'green' | 'amber' | 'red' | 'purple' | 'gray'` — Color theme.
  - `children: React.ReactNode` — Badge text/content.
  - `size?: 'sm' | 'md'` — Size variant (default: `md`).
- **Style:**
  - Base: `padding: 2px 9px` (sm), `4px 12px` (md), `border-radius: 8px` (sm) or `20px` (md), `font-size: 11px`, `font-weight: 500`.
  - Variants:
    - `green`: Background `--teal-light`, text `--teal` (Success, Active, Placed).
    - `amber`: Background `--amber-light`, text `--amber` (Pending, Review, In Progress).
    - `red`: Background `--red-light`, text `--red` (Rejected, Closed, Error).
    - `purple`: Background `--purple-light`, text `--purple` (Applied, Info, Processing).
    - `gray`: Background `--surface-1`, text `--text-secondary` (Inactive, Draft, Neutral).
- **Integration:** Replaces all custom badge implementations. Used for drive status, application status, user roles, audit log actions.

### 8.7 KpiCard (`components/admin/KpiCard.tsx`)
- **Purpose:** Top-of-dashboard metric summary tiles for admins.
- **Props:**
  - `title: string` — Metric label.
  - `value: number | string` — Primary metric value.
  - `icon: React.ReactNode` — Tabler Icons component (`16px`).
  - `trend?: { value: number; label: string }` — Optional trend indicator (e.g., "+12% vs last month").
  - `variant?: 'default' | 'success' | 'warning' | 'danger'` — Color accent for icon tile.
- **Style:**
  - Card: Background `--surface-2`, border `0.5px solid var(--border)`, radius `12px`, padding `14px 16px`.
  - Icon Tile: `28×28px`, `border-radius: 7px`, flex centered, background based on variant.
  - Metric Value: `20px`, `font-weight: 600`, `--text-primary`.
  - Label: `12px`, `--text-secondary`, `font-weight: 500`.
  - Trend Badge: `11px`, color `--teal` (positive) or `--red` (negative).
- **Motion:** `CampusMotion.scaleIn` entrance animation + `countUp` on numeric values.
- **Integration:** Used in admin dashboard home and super admin dashboard (total students, active drives, placement rate).

### 8.8 DepartmentScopeBanner (`components/admin/DepartmentScopeBanner.tsx`)
- **Purpose:** Role-scoped notification banner for department admins showing their assigned department.
- **Props:**
  - `departmentName: string` — Name of admin's assigned department.
  - `variant?: 'default' | 'compact'` — Display size (default shows full message, compact shows icon + name).
- **Style:**
  - Container: Background `--teal-light`, border `0.5px solid var(--teal)`, radius `8px`, padding `10px 12px`.
  - Icon: Tabler Icons `IconInfoCircle` (`16px`), color `--teal`.
  - Text: `12px`, `font-weight: 500`, `--teal`.
  - Message: "You are managing {departmentName} department. All views and actions are scoped to this department."
- **Integration:** Renders at top of all dept admin pages (dashboard home, student roster, drives). Integrated in FE-05/FE-06.

### 8.9 CSV Export Utility (`lib/utils/csv-export.ts`)
- **Purpose:** Client-side CSV generation and download for admin reports.
- **Functions:**
  - `exportToCsv<T>(data: T[], filename: string, columns: ColumnDef<T>[]): void`
    - Generates CSV from typed data array.
    - `columns` array defines headers and field extraction.
    - Creates blob, triggers browser download with `filename.csv`.
- **Integration:** Used in student roster export, drive applications export, global reports export (super admin).
- **Column Definition Example:**
  ```typescript
  const columns: ColumnDef<Student>[] = [
    { header: 'Roll No', accessor: (s) => s.rollNo },
    { header: 'Name', accessor: (s) => s.name },
    { header: 'Email', accessor: (s) => s.email },
    { header: 'CGPA', accessor: (s) => s.cgpa.toString() }
  ];
  ```

### 8.10 Component Usage Patterns

**Form Field Pattern:**
```tsx
<div className="field">
  <label>Field Label</label>
  <DatePicker value={startDate} onChange={setStartDate} />
</div>
```

**Filter Panel Pattern:**
```tsx
<div className="card">
  <div className="field-row">
    <div className="field">
      <label>Start Date</label>
      <DatePicker value={startDate} onChange={setStartDate} />
    </div>
    <div className="field">
      <label>End Date</label>
      <DatePicker value={endDate} onChange={setEndDate} />
    </div>
  </div>
  <div className="btn-row">
    <button className="btn btn-primary">Apply Filters</button>
    <button className="btn btn-outline">Clear</button>
  </div>
</div>
```

**Data Table with Pagination Pattern:**
```tsx
<div className="table-wrap">
  <table>
    <thead>
      <tr>
        <th>Column 1</th>
        <th>Column 2</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      {data.items.map(item => (
        <tr key={item.id}>
          <td>{item.name}</td>
          <td>{item.value}</td>
          <td><StatusBadge variant="green">Active</StatusBadge></td>
        </tr>
      ))}
    </tbody>
  </table>
  <Pagination
    page={page}
    pageSize={pageSize}
    totalCount={totalCount}
    onPageChange={setPage}
    onPageSizeChange={setPageSize}
  />
</div>
```

---

### 8.11 Drive Workflow Patterns

- **Step wizard.** A multi-step configuration is a row of `btn btn-sm` step buttons (`btn-primary` for the current step, `btn-outline` otherwise) with a ✓ on completed steps and `aria-current="step"` on the current one. Completion comes from the server's readiness result, not from client state, and the wizard opens at the first incomplete step. The create-drive dialog uses the same idea with `badge` chips (`badge-purple` current, `badge-teal` done, `badge-gray` upcoming).
- **Save draft / continue.** Every step ends with a `card` footer: an unsaved/saved status line, "Save draft" (`btn-outline`) and "Save & continue →" (`btn-primary`). Publishing is its own final step with a checklist (✅ done, ⚠️ with the issues listed, ⛔ blocking) and a disabled button until the server-computed readiness is clean and nothing is unsaved.
- **Locked vs editable.** A field the Super Admin locked shows its master value as plain text with a `badge-gray` "🔒 Set by the Super Admin"; an editable one shows the input with an Inherited / Overridden badge. In permission lists, `badge-teal` EDITABLE and `badge-gray` LOCKED beside a checkbox. A disabled input is guidance only — the server enforces the rule.
- **Lifecycle badges.** ASSIGNED/ARCHIVED `badge-gray`, CONFIGURED `badge-purple`, PUBLISHED `badge-green`, CLOSED and CANCELLED `badge-red`. Students see "Cancelled" (red `StatusBadge`) on a cancelled drive and in their applications, with the reason on the drive page.
- **Destructive confirmations.** Cancel and deadline extension expand an inline panel (reason `textarea`, at least 5 characters; a `datetime-local` input for the deadline) with a primary confirm button and a "Back" outline button. The reason is shown to affected people, so the placeholder says so.
- **Pipeline editing.** `PipelineEditor` is the one stage editor (Super Admin master stages, department proposals, drafts). A proposal always asks for a reason and shows any pending request as a ⏳ note; the current stages stay visible until it is approved.

### 8.12 Drive Workspace Patterns

- **URL tabs.** A workspace's tabs are links (`?tab=`), not client state, so each tab is shareable and only the open tab's data loads. Same look as 8.11's tab bar (accent underline on the current tab), with `role="tablist"` / `role="tab"`.
- **Filter bar.** Search input plus `select`s in one wrapping row, a "Clear filters" ghost button when any is active, the result count on the right and the export on the far right. Lists filter in the URL when the server pages them (applications, placements) and in memory when the whole set is loaded (students).
- **Bulk actions.** Selecting rows reveals a toolbar card (count, outcome, target stage, note, "Review…"). "Review" opens a dialog that shows what would move and what would not and why; the confirm button states the number that will actually move; the result lists every success and every failure. Only movable rows have a checkbox.
- **Placement confirmation.** A dialog that lists exactly what is recorded, the three consequences (permanent exclusion, history kept, audited), and a required acknowledgement checkbox before the primary button enables.
- **Read-only history.** Stage history opens inline under its row as an ordered list (from → to · outcome · when · who · pipeline version · note). Activity is a dot-list newest first, with an empty state.
- **Permission denied.** `PermissionDenied`: a centred card with a lock, one plain sentence and a way back. It never says whether the record exists.

### 8.13 Notification & Announcement Patterns

- **The centre lives under each role's dashboard** (`/student-dashboard/notifications`, `/admin-dashboard/notifications`, `/super-admin-dashboard/notifications`), so it carries that role's navigation; `/notifications` redirects. One component, three sets of copy.
- **Tabs are filters in the URL**: All, Unread, Drive, Application, Recruitment, Announcement, System, each with its unread count, as `filter-pill`s with `role="tablist"`.
- **Priority is a badge, not a colour guess**: URGENT `badge-red`, ACTION_REQUIRED `badge-accent`, WARNING `badge-amber`, INFO `badge-purple`, SUCCESS `badge-green`. An urgent or action-required row keeps a red left spine so it stays findable once it drops out of "Needs your attention".
- **Rows**: unread rows carry the accent background and a dot; the body opens the resource (the producer's own link for that role), with a separate "Mark read"/"Mark unread" ghost button on the right so reading and opening are different acts.
- **Preferences** sit at the foot of the centre (and on the student's settings page) as a list of checkboxes — only the events that role may mute, each with a plain sentence. The footnote states that CampusHire notifies in-app only and that urgent announcements always arrive.
- **Announcements** are cards (priority badge, scope and batch line, title, excerpt, author and time, attachment marker) linking to a full page that renders the text as text, never as markup.
- **Composing** is one card: title, body, then scope controls (department, audience, batches, priority) that only the Super Admin sees, publish/expiry times and an attachment. Two buttons: "Save draft" (outline) and "Publish now"/"Schedule" (primary). The managed list below shows status badges (`badge-gray` draft/archived, `badge-amber` scheduled, `badge-green` published) with Edit, Publish and Archive.
- **Deliveries** (Super Admin) is a `table-wrap` of fan-outs with status, how many were notified, attempts, the error and a "Re-send" button; the copy says plainly that re-sending skips anyone already notified.

### 8.14 Settings & Admin Account Patterns

- **Settings are sectioned, not scrolled.** A left column of `filter-pill` buttons (`aria-current`) switches one card at a time. Every role has its own page under its own dashboard.
- **Editable, read-only and role-restricted look different.** An editable setting is a `field` with an input; something another role owns is a label/value row with a line saying who sets it (a department admin sees the placement season, greyed, and knows why a drive date was refused); identity and password are a sentence plus a link to the sign-in provider, never a form.
- **Every setting says when it takes effect** — "prefilled into new drives", "applies to drives created from now on", "a drive you have already published is unchanged". A saved card shows when it was last changed and by whom.
- **Admin accounts is one table of people and invitations**: `badge-amber` invited, `badge-green` active, `badge-gray` disabled, with the history in its own column (invited when and by whom, resent count, accepted, disabled when, by whom and why).
- **Inviting says what it does**: "they get an email from the sign-in provider and choose their own password; CampusHire never creates or sends one", so nobody waits for a password to pass on.
- **Disabling is a dialog, not a confirm**: it lists what survives (account, drives published, applications moved, audit entries) and takes an optional reason that is shown to the admin.

### 8.15 Action-Required, Filter & Export Patterns

- **Action required** is the first card on each dashboard: a list of linked rows, each a priority badge (`badge-red` urgent with a red left spine, `badge-amber` soon, `badge-gray` to do), a bold title, a one-line reason and an arrow. Nothing waiting shows "✓" and a plain sentence, never a blank card.
- **Filters** live in one wrapping row above the list: search, then `select`s, then date inputs, with "Clear" only while any filter is active. Server-paged lists put filters in the URL so a filtered view is a link; the Super Admin's applications page uses a plain GET form for the same reason.
- **Export** is a `select` of dataset names and a "Download CSV" button. While the file is built the button says "Preparing…"; an empty dataset says so in a toast rather than downloading a header-only file; a refusal states why. The per-table export is labelled "Export this page" so nobody mistakes it for the whole dataset.
- **Reminder** is a ghost button that expands to an inline confirmation stating who it reaches and that it goes out once a day.

---

## 9. Screen Inventory Reference

| Module | Screens & File References |
|---|---|
| **Public** | `index.html` (Landing), `login.html`, `register.html`, `otp-verification.html`, `reset-password.html` |
| **Student** | `student-dashboard.html`, `student-profile.html`, `readiness-dashboard.html`, `notifications.html`, `settings.html` |
| **Admin** | `admin-home.html`, `admin-dashboard.html` (Student Directory), `add-student.html`, `excel-upload.html`, `post-drive.html`, `announcements.html`, `reports-analytics.html` |
| **Super Admin** | `super-admin-dashboard.html`, `department-management.html`, `admin-accounts.html`, `system-settings.html`, `global-reports.html`, `audit-log.html`; built since the prototype: Central Drives (create wizard, permissions, stages, assignment console, cancel / extend deadline) Pipeline Requests, Placements (global, read-only), Announcements and Notification Deliveries; Department Admin: Drive workspace (Overview, Eligibility, Eligible / Registered Students, Applications, Recruitment Pipeline, Placement, Activity); every role: its own Notifications centre and Announcements |
| **Shared Assets** | `styles.css` (Design tokens & layout rules), `motion.js` (Web Animations API engine), `drive-data.js` (Mock placement drive records) |

## Oxford motion, elevation and stats (Step 4, 2026-09-26)

- **Motion tokens:** `--ease-standard` (hovers), `--ease-out` (reveals,
  modals), `--dur-fast/base/slow/reveal` = 120/220/420/700ms. No springs or
  bounce; `--ease-student` is an alias of `--ease-out`. Page blocks
  (`.app-content > * > *`) and grid tiles fade up 14px on mount with
  `backwards` fill only — never leave a transform on a page block.
  Everything is disabled under `prefers-reduced-motion`.
- **Elevation:** `--shadow-chip` (outline buttons), `--shadow-card` (hover
  lift of clickable cards, −2px), `--shadow-shell` (modals, hero mock).
  Static cards stay flat with a hairline.
- **Stats:** `.dash-stat-card` 44px / `.kpi-card` 36px numbers, weight 500,
  −0.03em, tabular numerals, a 28×2px gold rule at the top-left corner and a
  hairline above the label.
- **Inverse chapter:** `--ink-900` sections with `--ink-800` cards and
  `--border-inverse` hairlines, gold ordinals and italic gold labels (used on
  the landing page "How it works" and footer).
