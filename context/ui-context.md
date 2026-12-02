# CampusHire — UI Design Language & Context

> **Source of Truth** for the CampusHire design system, UI architecture, and component library.
> Generated from `styles.css` and `motion.js`. All screens, components, and interactions must adhere strictly to these definitions.

---

## 1. Global Page Design Language & Core Foundation

### 1.1 Aesthetic Philosophy — Oxford design language
Since 2026-09-25 the whole app follows the **Oxford design system** (the same language as the sign-in / sign-up shell, §4.3; source: `context/Oxford Design System-handoff.zip`, never committed).
- **Frame:** a black chassis (sidebar + bezels) around an 18px-rounded white canvas with a faint gold inner hairline.
- **Grid:** the canvas background carries six faint vertical grid lines (since 2026-10-02 white at 4% over the deep navy canvas, §1.4d). **Page background only** — cards, tables and panels keep their own surfaces on top.
- **Elevation:** hairlines (`1px solid #E6E6E6`), not shadows. Only modals and the primary button's glow cast a shadow. No gradients except the primary button's top glow. **Exception (§5.6):** a restrained brand-gradient perimeter ("glowing border") is allowed on a few approved prominent actions; data-heavy UI keeps ordinary hairlines.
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
| `--text-secondary` | `#3D3D3D` (was `#4A4A4A`, darkened 2026-10-04) | Body copy, form labels, navigation, metadata |
| `--text-muted` | `#5C5C5C` (was `#6B6B6B`; darkened 2026-10-04) | Table headers, KPI labels, timestamps, hints |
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
| `--gold-dark` | `#856633` | Gold text on white (eyebrows, `badge-gold`) — AA on white and on `--gold-light` (was `#8A6A35`, 4.46:1 on `--gold-light`; darkened 2026-10-04) |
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

**Student pages type steps (2026-10-04):** inline sizes on the student portal use only `11` (badges, captions), `12` (labels, meta, table headers), `13` (UI text, table cells), `14` (body, page descriptions, status-box titles), `16` (card / sub-section titles), `18` (card section titles, incl. `.section-title` in Settings), `20` (full-page empty / error headings) and `28` (page titles). No half-pixel or 9–10px sizes. Page descriptions under a `.page-title` are `14px` with `4px` top margin.

---

### 1.4 Global Spacing & Layout Shells

#### Core Layout Shells
1. **Authenticated App Shell (Admin, Student, Super Admin) — "Chassis & Floating Screen"**
   - **Chassis:** `components/shared/app-shell.tsx`. Full-viewport `flex bg-black`; the sidebar and the bezels share one black background so they read as a single frame.
   - **Canvas (`.app-canvas`):** the page sits in a rounded (`18px`) white canvas with a faint gold inner hairline and the six-column Oxford grid background, inset `py-2.5 pr-2.5 pl-0` — bezels on top, right and bottom, none on the left where it meets the sidebar. The canvas scrolls internally (the grid stays put); the shell itself never scrolls. `.app-content` pads pages `32px 40px`.
   - **Big screens (2026-10-04, raised the same day):** each page root (`.app-content > *`) is scaled with CSS `zoom`: `1.1` from 1440px viewport width, `1.2` from 1680px, `1.28` from 1880px (a 1920px screen: body ≈16.6px, table headers 16px, titles ≈38px), `1.4` from 2300px, `1.6` from 2800px. From 1440px badges / tab counts have a `12px` floor and table headers `12.5px` (before zoom). The sidebar doesn't zoom (JS-measured icon morph); its labels go to `15px` from 1880px. Menus and dialogs portaled to `<body>` stay at 1×.
   - **Content width:** every page root is capped at `1280px` and centred. **Student portal (2026-10-04): `1600px`**, detected in CSS by the student nav link (`.app-frame:has(a[href='/student-dashboard/applications'])`), so the wide screen is used instead of empty navy bands. Student reading pages keep a narrower inline cap: drive detail and the announcements list `1280px`, an announcement `1100px`. The profile page (`.profile-page`) and Settings grid are `1600px`.
   - **No header bar** on screens ≥768px: notifications, settings, search and sign-out live in the sidebar. Phones are the one exception — see §1.4b.
   - **Default state:** docked (56px) at every width from 768px until the user expands it; see §1.4b.
   - **Sidebar (`components/shared/sidebar.tsx`)** has two states, remembered in `localStorage` (`campushire.sidebar.collapsed`):
     - *Dock* (`w-14`): brand button (opens the sidebar), then every nav section as a round icon button — same icons and order as the expanded view, groups split by a hairline, active page in an Oxford Blue circle, right-anchored tooltips (fixed-position so the scrolling dock can't clip them), gold unread dot on Notifications — and the user's initials (on navy) pinned to the bottom, opening an account menu (Settings, Log out).
     - *Expanded* (`w-[260px]`): glowing gold brand dot + search toggle + collapse (the page search is a `.nav-search` pill: 36px, `#0D0D0D` fill, `#262626` edge, CSS-drawn magnifier, blue focus ring; 44px / 16px text in the phone menu). The sidebar search row stays mounted and slides open / shut (`.nav-search-reveal`: grid row 0fr → 1fr over 280ms with a soft ease, fade, the pill settling 6px), so the nav below glides; closed it is `inert` + `aria-hidden` and the input `tabIndex=-1`; the search button shows a pressed state while open; reduced motion turns the transition off; grouped nav as pills (`text-neutral-300`, `rounded-full`, 16px icons, hover `#141414`, active pill Oxford Blue with a light-blue inner hairline); group titles are italic gold eyebrows; unread count is a `badge-gold`; a bottom account card with avatar, name, role label and a Settings link. There is no "New …" primary-action button.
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

### 1.4a Concentric Dock & Aperture (sidebar, 2026-10-01)
The authenticated shell's rail (`components/shared/sidebar.tsx`). One contract holds geometry and physics: `components/shared/dock-geometry.ts` (unit-tested). CSS carries only surfaces (`.dock-capsule`, `.dock-layer` in `globals.css`).
- **Widths and bezel:** collapsed 56px, expanded 260px, 10px bezel, canvas radius 18px (`--radius-shell`, unchanged).
- **Dock triggers:** every collapsed trigger (Open sidebar, each nav link, Account options) is a 36×36px soft square with 12px corners. This narrow exception replaces the previous circular dock icons. The avatar stays 32px inside its 36px target.
- **Endpoints:** a 55px top box (19px clearance + 36px) and a 74px footer (19 + 36 + 19) in **both** modes. The top control's centre is at 37px and the account trigger's at **H − 37px**, which doesn't drift during the width spring. The expanded footer's hairline is an inset shadow, so it adds no height.
- **Aperture capsule:**
  - One rigid capsule **per role**, 34px tall with fully rounded ends (radius **17px**, half its height; the owner chose a pill over the plan's 8px concentric corner). It sits at left 66px (rail + bezel).
  - Its width is fixed per role: that role's longest dock label (including "Open sidebar" and "Account options"), measured in the real font (13px / 500), plus 2 × 16px padding and 2 × 1px border (`capsuleWidthFor`). It is measured once per role and again when web fonts load, never per hover. Measured: student 137px ("Self Assessment"), department admin 135px ("Announcements"), Super Admin 170px ("Institutional Overview"). 208px is only the pre-measurement fallback.
  - Solid #141414 with a subtle edge and shadow, overflow hidden, and no pointer capture.
  - It renders in a body portal, so the scrolling dock can't clip it.
  - Inside, a clipped track holds every label at its own trigger's row and moves by **exactly −(capsule top)**. One spring value makes both writes, so the text stands still while the window glides.
  - Endpoint labels are "Open sidebar" and "Account options", never the user's name.
- **Physics (exact, never a duration tween):**
  - The width spring is stiffness 350, damping 34, mass 0.8.
  - The capsule spring is stiffness 440, damping 32, mass 0.55.
  - Both run on a small rAF driver (`spring-driver.ts`, fixed 1/240s substeps, frame-rate independent). It writes straight to styles: no animation library, and no React re-render per frame.
  - Retargeting keeps the live position and velocity.
- **Mode change:**
  - Both layers stay mounted. On a toggle (2026-10-01, owner request) they **morph** instead of only cross-fading (`components/shared/sidebar-morph.ts`). Every element both layers share — brand dot, each nav item's icon, the account avatar (`data-morph="<key>"`, `data-morph-size`) — glides from its old position to its new one and resizes (dock icon 20px ↔ expanded 16px).
  - The expanded layer's text (`data-morph-fade`: labels, group titles, brand name, header buttons, name, Settings) fades in from 35% of the way open. Closing fades it out quickly while the icons glide home.
  - The morph is driven by the width spring's own frames, so it keeps the exact §1.4a physics, including overshoot. It ends, clearing every inline style, when the spring settles. A reload (preference applied, not sprung), a hidden rail (phones) and reduced motion skip it.
  - The 160ms opacity cross-fade remains only as the fallback when no morph runs.
  - The inactive layer is `inert` and `aria-hidden` immediately, so only one nav is focusable.
  - Keyboard focus on a toggle moves to the destination toggle. If the account menu is open, it closes and focus goes to the destination account trigger.
- **Interaction:**
  - Mouse hover shows the capsule: it jumps on first reveal, then glides between icons.
  - Keyboard `:focus-visible` owns visibility over hover. Mouse clicks never pin it open.
  - An 80ms grace period stops flicker when crossing group separators.
  - The capsule hides on leaving the dock, on Escape, while the account menu is open, during collapse/expand, until the rail has finished collapsing, on route change, and on viewports narrower than 290px.
  - Touch never depends on hover.
- **Scroll:**
  - On short screens the middle nav scrolls with its scrollbar hidden, so icons stay on the centre line.
  - Rows whose trigger centre is outside the scroller are omitted. The shown label re-anchors directly (no spring chase) on scroll, resize and font load.
- **Startup:** the stored `campushire.sidebar.collapsed` preference is applied by setting the width, not springing it. Springs and cross-fades switch on a frame after that commit.
- **Reduced motion:** springs jump, and there's no cross-fade or capsule fade.
- **Forced colours:** Canvas and CanvasText edges, no shadow.

### 1.4b Responsive shell (phones & tablets; navigation redesign 2026-10-02)
Spec: the owner's *CampusHire sidebar and top navigation redesign* plan (2026-10-02; copy in `docs/planning/NAVIGATION_REDESIGN_IMPLEMENTATION_PLAN.md`), replacing the 2026-10-01 tablet drawer. Widths are CSS pixels; width decides the mode, not the device (an 844 × 390 landscape phone gets the sidebar).
- **One route list:** `components/shared/nav-config.ts` holds every role's navigation, Settings route and role label. The sidebar, the dock and the phone panel all read it, so every route is reachable at every width. Visibility is not permission; the server still enforces access.
- **State (`components/shared/shell-state.ts`, unit-tested):** two separate values. `collapsed` is the user's sidebar choice, stored as `campushire.sidebar.collapsed` (`1` docked, `0` expanded — the key earlier releases used, so saved choices still apply). Missing, empty, unexpected or unreadable values mean **docked**. It is written only by an explicit expand/collapse — never by a resize or the phone panel. `phoneNavOpen` is transient: it starts closed, is never stored, and closes when the viewport reaches 768px.
- **≥ 768px (tablet, laptop, desktop — one rule):** the sidebar, **docked (56px) by default**, expanded in place to 260px when the user chooses, with the §1.4a physics and focus hand-over. There is no tablet exception: at 768px an expanded rail leaves a 500px canvas, and pages reflow into it (tables keep their own horizontal scroll); nothing is scaled down or forced closed.
- **Startup:** server render and first client render are docked. The saved choice is read in a layout effect after hydration and **set, not sprung** (`dock-static` until the next frame). Known limit: a user whose saved choice is expanded sees the server-rendered dock until hydration, then one 56 → 260px step — the server cannot read localStorage.
- **< 768px (phone):** no side rail (`hidden`, so it is out of the tab order and the accessibility tree). A black **top bar** (`.phone-bar`): 52px of controls below `env(safe-area-inset-top)`, 6px (or the safe-area inset) side padding — menu button left (accessible name, `aria-expanded`, `aria-controls` while open), CampusHire centred, Notifications right with the gold unread dot and an accessible unread count. This is the documented exception to "no header bar".
- **Phone navigation panel (`components/shared/mobile-nav.tsx`):**
  - A Radix dialog anchored to the top edge (`.phone-nav-panel`): full width, black, rounded lower corners (20px), `max-height: 88dvh` (fallback `88vh`, padding included) over a dimmed backdrop (`.phone-nav-backdrop`). The page keeps its size and scroll position underneath; nothing pushes or scales it.
  - Its header row (`.phone-nav-head`) repeats the bar's exact geometry — close (left), CampusHire title (centre), Notifications with the same unread state (right) — so opening reads as the bezel extending downward.
  - Below: page search (16px text so iOS does not zoom; Enter follows the first result), grouped role links (44px pills with icons, active state, unread `badge-gold`, pending spinner, long labels truncate), then avatar or initials, name, role label, and Settings / Log out (44px). The links scroll on their own (`overscroll-behavior: contain`). At viewport heights ≤ 560px the search, links and footer share one scroll body so Settings and Log out are always reachable; the header stays pinned.
  - Focus goes to the close button on open (never the search box, so no software keyboard). Tab is trapped; Escape, the close button and the backdrop close it; focus returns to the menu button. If the window widens to 768px while it is open, it closes and focus moves to the sidebar's visible toggle (`data-sidebar-toggle`).
  - Accepted navigation closes it once the new page is current; the current page's link (or Notifications / Settings when already there) closes it at once. The search is fresh on every opening (content unmounts on close).
- **Unsaved-changes guard:** search Enter (phone panel and the expanded sidebar) follows the first result by clicking its real link, so `useUnsavedChangesGuard` sees it exactly like a pointer click. Cancel keeps the page, the draft, the open panel and the query; the sidebar search closes on an accepted route change.
- **Frame:** `.app-frame` is `100dvh` (fallback `100vh`), so mobile toolbars never cover content. Bezels are 6px on phones (sides and bottom), 8px on tablets and 10px from 1024px. The canvas radius is 14px on phones and 18px from 768px. Bar, panel header, panel body and footer pad for safe-area insets.
- **Page gutters (`.app-content`):** `36px 44px 56px` from 1024px; `28px 24px 48px` at 768–1023px; `24px 20px 40px` at 640–767px; `20px 16px 40px` below 640px. The spec's 24–32px gutter for 1024–1279px is left to Stage 2 (layout primitives).
- **Unread count:** fetched once by the shell and passed to every nav surface. It is never fetched per surface.
- **Panel motion:** a 260ms downward reveal (`clip-path` from the header row's bottom edge to the full panel, rounded leading edge) with the contents settling 8px upward-to-rest and a 220ms backdrop fade; closing reverses in 180ms. Radix `data-state` keeps it mounted through the exit. Nothing is scaled. None under reduced motion (opens and closes immediately).

### 1.4c Layout glide (signed-in pages and dialogs, 2026-10-01)
Owner request: when something the user does moves things on the page, they should move smoothly, not jump. `components/shared/layout-glide.ts`, attached by the shell to `.app-content` and by `components/ui/dialog.tsx` to every `DialogContent`.
- **What glides:**
  - Cards and tiles, list rows, table rows and `.table-wrap` (`GLIDE_SELECTOR`), plus anything marked `data-glide`.
  - **Every item of a wrapping flex row or a grid** (added after the owner saw the profile header's "Profile Completion / Save changes" group vanish and reappear on the next line when the sidebar opened). Button groups dropping under a heading and card grids losing a column now glide.
  - Opt a subtree out with `data-no-glide`.
- **Appearing:** blocks that appear right after an action (a section's content, a tab panel) fade in over 200ms. If more than 60 appear at once it is a new page, which never animates in.
- **When:** only after a user action — pointer, key, input/change, window resize — within 700ms. That covers the sidebar opening or closing (the page follows its width spring frame by frame), filters and searches changing lists, sections expanding, and the window resizing. First paint, a route's new content, and images or fonts arriving are re-measured, never animated. This keeps the "no load animations on dashboards" rule.
- **How:** positions come from the layout (offset chain), so scrolling (the page or a sideways table) and transforms never count as movement. A moved block is offset with CSS `translate` back to where it appeared, before the frame paints, and a critically damped spring (k 260) returns it to zero. `translate` composes with any existing `transform`, such as hover lifts. A block inside another moving block only glides by its own extra movement.
- **Cost:** idle, it is two observers. Non-user changes are re-measured once, 150ms after things go quiet. It measures only while something is moving, animates only blocks near the viewport, caps at 400 tracked blocks, and stops a few frames after everything settles. Reduced motion turns it off.

### 1.4d Deep navy canvas (signed-in pages, option D, 2026-10-02)
The owner tried the landing page's light-blue atmosphere on the three roles' pages, rejected it, compared five options on the real dashboard (`docs/design/background-options.png`) and picked **D · Deep navy**. Styling only, in the last `@layer components` block of `globals.css`; no markup or logic changed.
- **Canvas (`.app-canvas`):** `#06182F` with a blue glow from the top left (`--accent-glow`, .22), a gold glow at the bottom right (`--gold-rgb`, .28) and the six grid lines in white at 4%. Static: the canvas doesn't scroll (`.app-content` does), and nothing animates.
- **Surfaces are unchanged inside:** cards, tables, KPI tiles, panels and fields keep the normal tokens and float on the navy with a faint white edge and `0 10px 30px -12px rgba(0,0,0,.5)`. Nested surfaces stay flat.
- **"On navy" text:** only things that sit straight on the canvas switch to the `--on-navy-*` tokens (`#F3F6FB` text, 90% / 78% white for secondary / muted (raised from 80% / 68% on 2026-10-04), 12% white hairlines, `#A9C8F2` links, `#D9B88A` gold). That covers the page title and its description, the page header row (only if it holds no cards), `.dash-section-head`, `.profile-tabs`, empty states (`.empty-state`, `*-empty`) and a section's heading row (`section > div:first-child` with an h2/h3). None of it applies inside a light surface (`.card`, `.table-wrap`, `.panel`, `.stub-page`, `.drive-identity`, dialogs, white/`--surface-*` backgrounds).
- **Light surfaces reset their own tokens:** custom properties inherit, so a heading row that turns light also passes those values to any white card inside it. Every `.card`, `.table-wrap`, `.panel`, `.stub-page`, `.drive-identity`, `.kpi-card`, `.dash-stat-card`, `.quick-action`, `.drive-card` and dialog in `.app-content` therefore sets the normal dark text, border, gold and accent tokens and its own `color` again. Fixed 2026-10-02 after the student Applications "Application Summary" KPI tiles rendered light text on white.
- **Drive workspace (2026-10-04):** the configure / view / edit screens' back link (`.drv-back`), company header (`.drv-ws-head`, with a white initial tile `.drv-ws-mark`, 30px title) and the configure step heading (`.drv-step-head`) also use the on-navy tokens; the source and status pills and outline buttons inside keep the normal tokens.
- **Loose text on the navy (student pages, 2026-10-04):** a heading, paragraph, plain link or ghost button placed straight in a page's root container (`.app-content > div > …`) with no card behind it also takes the on-navy tokens: back links (drive detail, announcement detail), full-page empty / error / "Not Eligible" states, and notes between cards. Elements with their own background are excluded. Ghost buttons there hover to 8% white. The phone profile section picker label is on-navy secondary.
- **Filter pills on the navy (2026-10-04):** outside cards, panels and dialogs, an inactive `.filter-pill` is clear glass (5% white fill, 18% white edge, on-navy secondary text; hover 10% / 32%) and the active one is a white pill with navy text. Inside a light surface the normal pill (white / solid navy active) applies.
- **Tab strips, toolbars and pagers on the navy (2026-10-04):** `.drv-tabs`, `.drv-toolbar`, `.toolbar` and `.pagination` outside a light surface take the on-navy tokens (tab text 80% white, active tab `#DBE8FA` with a `#A9C8F2` underline, labels light). Controls inside (fields, outline buttons, pills, badges, page buttons, anything with its own background) keep the normal tokens; a primary button there is a white pill with navy text; ghost buttons hover 8% white.
- **`.on-navy` (opt-in):** for a plain container on the navy that holds loose headings, labels or notes (admin Announcements "From the placement office", the import page's access-requests section, filter rows on the department roster, Super Admin placements and drive applications). Cards, controls and anything with its own background inside keep the normal tokens.
- **Fields on the navy** always get a white fill and dark text, whatever their own styles say.
- **Don't put an inline `background` on navy-sitting text controls** (e.g. `background: transparent` on a tab button): the `.on-navy` / toolbar resets treat any `[style*='background']` as a light surface and switch it back to dark text. Buttons are already transparent from preflight.
- **Controls on the navy:** buttons, pills, fields and avatars inside a header keep the normal tokens. A primary button in a page header is a white pill with navy text. The active profile section is a white pill; hovers are 8% white.
- **New page rule:** text placed directly on the canvas must use one of the covered shapes above (or go inside a card). Otherwise it renders dark on navy.
- **Rollback:** delete the "Deep navy canvas (option D)" block at the end of `globals.css`.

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

### 3.9 Department Insights / admin Reports (`.insights-*`, 2026-10-04)
- **Page:** `.insights-page` is a size container (`insights`); its grids follow the page's own width, so the sidebar and the big-screen zoom never leave an orphan tile.
- **Filters (`.insights-filters`, on the navy):** each filter is a labelled field (`.insights-filter` → 12px label + `.select`, 38px tall, ≥180px wide); "Clear filters" ghost button beside them.
- **KPI row (`.insights-kpis`):** six `.kpi-card.insights-kpi` tiles — Eligible, Applied, Placed, Placement rate, Participation rate, Active drives. 2 columns, 3 from 620px of page width, 6 from 1080px. Tile: 13px label, 32px value, 12.5px muted caption giving context ("of N on the roster", "X% of eligible"); rate tiles add a 6px `.insights-meter` (teal for placement, navy for participation).
- **Chart palette (CSS vars on `.insights-page`, validated with the dataviz checker):** funnel = one blue, light → dark (`--viz-stage-1` `#86B6EF`, `-2` `#3987E5`, `-3` `#1C5CAB`; ordinal check passes, light end 2.11:1 on white); `--viz-placed` `#1C5CAB` (same deep blue wherever "placed" appears), `--viz-not-placed` `#EB6834` coral (CVD ΔE 24.4 vs placed), `--viz-neutral` `#BCBAB2` for not yet eligible. Rate meters use the same colours (participation `-stage-2`, placement `-placed`). Donut slices are separated by a thin white seam; bar ends are 4px rounded.
- **Charts (superseded 2026-11-30):** the page now uses the chart kit (§3.13): stat tiles, a funnel, a tall segmented bar in place of the donut, and a "Drives this season" table with an outcome bar per drive. `BarChart` and `DonutChart` were removed.

### 3.10 Super Admin Campus Drives & All Students (2026-10-05)
- **Campus Drives (`central-drives-view`, `central-drive-detail-panel`):** KPI values all `--text-primary` 32px with an 8px coloured dot before the 13px label (the dot carries the tone; values never take status colours). The list and detail columns are `.on-navy`. Search is an `.input` (40px, 14px); the status / department selects are `.select` 38px. List cards: company 15px/600, role 13px, meta 12px, department codes 12px with 11px badges (no 9–10px text). Detail panel: title 20px/500, tabs 14px with 10×16px padding, summary tiles bordered `--surface-0` with the same dot pattern and 26px values, body copy 14px / 1.6.
- **All Students (`.students-filters`):** one `.on-navy` panel. Row 1: `.students-search` (`.input`, 42px, up to 560px wide), Search, the filter sheet, Export CSV pushed right. Row 2 (`filters-inline`, hidden on phones where the sheet takes over): labelled Department / Batch `.select` fields (12px label, 38px, ≥200px), status and "Has backlogs" as 38px `.filter-pill`s, Clear filters. Table: name 14px, email / MIS / batch lines 12px, roll number 13px, CGPA 500 weight; page header has a 14px description with the count.

### 3.11 Roadmap preview pages (`features/roadmap`, 2026-11-30)
- **Frame:** every preview renders inside `PreviewPage`: the page title and a 14px description straight on the navy (the covered page-title shapes), then a `.card` banner with a 3px `--amber` left edge, an amber "Preview · sample data" badge and one sentence saying nothing is saved. Never ship a preview without this banner.
- **Layout:** the root grid and any single-column grid holding a table use `gridTemplateColumns: "minmax(0, 1fr)"`. Without it a wide `.table-wrap` stretches the grid column past the viewport instead of scrolling inside itself. Two-up sections use `repeat(auto-fit, minmax(min(100%, 420px), 1fr))`.
- **Reused parts only:** `.card` + `.section-title`, `.table-wrap` tables, `.kpi-card` (`PreviewStat`), `.pref-row` + `.toggle-switch`, `.activity-item`, `.attn-item`, existing badge colours, `btn` variants, and the design-system `DateTimePicker` (never a native date input; a test enforces this).
- **State colours:** met / verified / passing = `--teal` or `badge-green`; needs action or provisional = `--amber` / `badge-amber`; failed or blocked = `--red` / `badge-red`; AI-originated items carry `badge-purple` ("AI draft", "AI recommendation") so a person can always tell them from staff input.
- **Dates on client components** go through `formatIst` (hand-formatted IST, e.g. "3 Dec 2026, 2:30 pm"). `toLocaleString` output differs between Node and browsers and causes hydration mismatches.
- **Loading / error:** each preview route re-exports `preview-route-loading` (header, banner and two card skeletons) and `preview-route-error`.

### 3.12 Resume sheet (`features/resumes`, 2026-11-30)
- An A4 sheet (210 × 297 mm, 16 mm padding) in Georgia/serif, black on white with `#444` secondary text, on purpose: it is a printed document, not app UI, so it deliberately does **not** use the theme tokens or the navy canvas. This is the one sanctioned exception to "no hex in components".
- Print CSS hides everything except `.resume-print-root`, sets `@page { size: A4; margin: 0 }` and removes the screen shadow. Section headings are 10.5pt uppercase with a hairline rule; entries avoid page breaks inside.

### 3.13 Chart kit (`components/charts`, 2026-11-30)
Built with the dataviz skill and used by every report page (Super Admin Placement reports, department Reports, Cohort Analytics). CSS: "Data visualisation kit" at the end of `globals.css`.
- **Form first:** a headline number is a `StatTile` (one `hero` per view, 48px, with an optional meter); a ratio against its whole is a meter; magnitudes are `RankedBars` (one hue, largest first, value at the tip, optional reference line such as the institution average); a funnel is `FunnelRows`; one whole split into parts is a `SegmentedBar` (tall, 28px), never a donut or pie.
- **Colour by job:** the funnel is the ordinal ramp `--viz-stage-1..3`; magnitude is `--viz-stage-3`; categorical slots are `--viz-placed`, `--viz-cat-2`, `--viz-cat-3`, then `--viz-neutral` as the de-emphasis grey. All validated on the white card surface with the skill's checker. `--viz-cat-2/3` and the grey are under 3:1, so they always appear with a legend and a table view.
- **Marks:** bars 12px (never over 24px), 4px rounded data end, square baseline; 2px surface gap between segments; hairline reference lines; text never wears the data colour.
- **Every chart is a `ChartCard`:** title, one-line note, a legend for two or more series, and a "Show as table" twin. Tooltips come from each mark's `data-tip`, on hover and on keyboard focus.
- **Tiles:** `.viz-stats` wraps; on phones two tiles a row, the hero across both, non-hero values 24px.

### 3.14 Navigation: Labs (2026-11-30)
- Each role's roadmap previews live behind one sidebar entry, **Labs** (`FlaskConical`), which opens a page of cards grouped by purpose (`features/roadmap/labs.ts`, `LabsHub`). The Labs item stays current on every preview page it lists (`isNavActive`). The student sidebar lost AI Analyzer, Self Assessment and Readiness, and each admin sidebar lost its preview group: from about 22 / 14 / 17 links (super admin / department / student) to 13 / 9 / 8.

### 3.15 Phone and touch rules (2026-11-30 audit)
- **No text under 11px**, anywhere (raised every 10–10.5px rule and inline size; `components/ui` untouched).
- **Grids shrink:** a grid column is `minmax(0, 1fr)`, never a bare `1fr`, so a badge row or a long select cannot push the page sideways. Skeletons wrap (`auto-fit`) instead of forcing a column count.
- **Selects** never grow past their container (`select.input { min-width: 0; max-width: 100% }`).
- **Touch targets** (`pointer: coarse` or ≤640px): `.btn` at least 40px, `.btn-sm` / dashboard card buttons / section links at least 36px; toggle switches keep their drawn size with a larger invisible hit area.
- **Pills are one line** (`.badge { white-space: nowrap }`). A status pill is one or two words ("Draft", "Blocked", "In review"); the reason goes under it as an 11px muted note, never inside the pill.
- **Size by the space, not the screen.** The sidebar (open ≈260px, docked 56px) changes a page's width as much as the device does, so layout rules for tables and tile rows key off the space they get (container queries, or rules that hold at every size), never only a phone media query. Audits run with the sidebar open at 840, 1024 and 1366px as well as at phone width.
- **Tables:** every cell in a `.table-wrap` / `.drv-table-scroll` is at least 112px wide and headers stay on one line, at any size, so a squeezed table scrolls sideways inside its wrapper instead of stacking a date or label five lines tall. Every table sits in one of those wrappers. `.table-wrap` draws scroll shadows on the side that has more. A table people use often should fit without scrolling beside an open sidebar: fold secondary columns into the main cell (Admin Accounts: department and state under the name; actions stacked), and keep a date on one unbroken line under its label.
- **Fixed sets of tiles split evenly** (`.tiles-even-wrap` > `.tiles-even[data-n]`, container queries): 2 → 1|2, 3 → 1|3, 4 → 2|4, 6 → 2|3|6, never 4 + 2 or 3 + 1. Labs groups do the same (`.labs-grid[data-n]`). A list whose length depends on data (drive cards) may end with a short row.
- **Buttons on phones** may wrap only as a last resort: in a flex row a `.btn` keeps its full label (`flex-shrink: 0; max-width: 100%`) and the text beside it gives way; a button inside a table cell stays one line.
- **Choice pills** with long options (the gender toggle) are separate one-line pills that wrap whole when space runs out, at any width.
- **One status per card:** a card shows a single status pill that tells the truth (the student drive card shows the application outcome, not "In progress" next to "Not selected"), and drops chips that repeat what another element already says.

### 3.16 Dashboard layouts (2026-12-01)
Layout ideas from the dashboard-design guidance (abdiraimov-otabek/dashboard-design-skill, MIT; read as reference, not installed), drawn only in this project's tokens and chart kit. Pieces: `components/charts/dashboard.tsx`; CSS "Dashboard layout" in `globals.css`.
- **One question per page.** Institutional Overview: "is placement on track, and which department needs me?" (Monitor grid). Placement reports and department Reports: "how is it going, and where does it come from?" (Classic strip).
- **Page order:** `DashHeader` (title + ⓘ, controls and pills on the right) → the action panel only when something is waiting (otherwise a "Nothing waiting" pill) → `KpiStrip` → the main view → paired breakdowns → the detail table. Pages are wide (`DashPage`, up to 1640px).
- **Wordless:** names, numbers and a two- or three-word baseline ("of 35 eligible") on screen; every explanation is a tooltip (`InfoTip`, `data-tip`), always the dark card. No sentence under a number or a chart title.
- **KPI strip:** one card, tiles split by hairlines; label + grey icon square, a 30px value, the baseline; even splits by count (3 across always, 4 → 2|4, 6 → 2|3|6). Warm value only when the number itself is the problem (nothing open).
- **Attention lives on the data:** a department row carries its flag (warm chip, warm bar) and its action ("Open") beside it. Rule in `features/departments/domain/department-attention.ts` (10+ points under the institution's rate, or under half the pool applying; pools under 5 never flagged).
- **Ranked lists:** name left, value and a muted aside right, a 3px bar along the row's bottom edge, an optional reference line (the institution's rate).
- **Step funnel:** equal-height bars, each its share of the first step, the drop between steps as a chip; the largest drop is warm. Figure chips under it hold exact counts, never a figure that could be wrong (no "applied, not placed": off-campus offers have no application).
- **No holes:** panels on the 12-column `DashGrid` are paired by content height; a naturally short panel uses `align="start"` rather than stretching half empty.
- **Numbers agree:** a figure appears once as a claim and matches everywhere (the Department Overview's drive list uses the Drives page's own query). Proportional digits on big figures (this font's tabular full stop reads "37 . 5").

### 3.17 Dropdowns and the Placements page (2026-12-01)
- **Every single-choice `<select>`** has one look: no native arrow, a 15px grey chevron 11px from the right, 34px of right padding, `--field-border` with `--border-strong` on hover and the accent focus ring. Two parts in `globals.css` ("Dropdowns"): a zero-specificity base (`:where(select)`, so a component's own rule still wins and a bare select still looks like a field) and an unlayered rule for the chevron, which must beat older `background` shorthands. `.select-sm` is the compact size; never set a select's padding inline (it would cover the chevron). The date picker's month/year selects (`.dp-select`) keep their own.
- **Placements (Super Admin):** header → a five-tile strip for the current view → department tabs (white pill when active, count in a chip) that are both the breakdown and the department filter → one table card: toolbar (search with icon, company, batch, date range, a Placed / Revoked / All segmented control, Clear, Export page), the table (initials avatar, company over role, right-aligned package, a source dot: blue for a campus drive, grey for off-campus; a Status column only when revoked records can show; revoked rows struck through), and a footer with "Showing a–b of n" and the pager.
- A five-tile strip lets its first tile span the row on narrow screens (1 + 2 + 2), all five across from 760px.

### 3.18 List pages and the open dropdown list (2026-12-02)
- **One pattern for every list page** (CSS "Data table pages", `dt-*`; helpers in `components/shared/data-table.tsx`): `DashHeader` → filter tabs on the navy (`.dt-tabs`, white pill when active) → one `.card.dt-card` holding a single `.dt-toolbar` row (search pill with icon, selects, a `.dt-segment` switch, toggles, actions pushed right), the `.dt-table`, and `DataTableFooter` ("Showing a–b of n" + pager). Used by Placements, both student lists, Departments and the Audit Log.
- **Tables:** a person column has an initials avatar (dropped on phones) with the name over one muted line; numbers right-aligned (`.is-num`); a backlog count above 0 is a warm `.dt-warn` chip; a status that is the same on every row is not a column (Placements' Status, Departments' Status appear only when the view can differ); a rare second badge sits under the status (`.dt-sub-badge`) instead of its own mostly-empty column. When a row opens a record, the **name is the button** (`.dt-name-link`) and there is no separate View column. Only a person column needs 190px (`td:has(> .dt-person)`); data-table cells use an 84px minimum instead of the general 112px.
- **The open dropdown list** (customisable select, `appearance: base-select`, Chrome / Edge 135+): a white 12px-radius panel with a soft shadow, 34px options, a light hover, and the chosen option in `#e8f1fc` with an accent ✓ at the end. Other browsers keep their native list; the closed select is styled everywhere (§3.17).
- **Primary buttons in a card** on a page whose header is on the navy stay navy: the "white pill on the navy" rule now skips anything inside a card, table or dialog.

### 3.19 Drive workspace, department admin (2026-12-02)
- **Shell** (`/admin-dashboard/drives/[id]`, CSS "Drive workspace", `drv-*`): the drive header → one `.card.drv-bar` with the lifecycle badge (`LifecycleStatus`, help in a tooltip) and three short facts (applications, window, deadline) on the left, and the tools on the right (compact Export CSV, Remind students, Close / Archive / Cancel from `LifecycleActions`) → pill tabs on the navy (`.dt-tabs`, links), Applications with a count chip.
- **Overview:** the six-tile KPI strip (the only place those counts appear) → "The drive" (7 cols: four fact tiles, the job description clamped to five lines with Show full description, skill chips) beside Logistics and Recruitment process cards (5 cols).
- **Eligibility:** "Who can apply" as a checked list with the live eligible count as the panel figure, beside a "Changing the rules" card (locked note or the edit link).
- **Eligible / Registered, Applications, Placement:** the §3.18 `dt-*` table card. Applications folds batch under the roll number and the applied date under the stage, and stacks its row buttons when its card is under 820px (container `drvapps`), so it fits beside the open sidebar at 1024px; expandable history / submission rows use `.dt-detail-row`. Promote students sits at the end of the toolbar with its explanation in a tooltip.
- **Pipeline:** one stage table (numbered, type / schedule / venue / visibility as the muted line, counts right-aligned) — editing swaps the table for the editor in the same panel — beside a Pipeline card (version, who can change it, the action, a pending proposal) and a History card. The duplicate count tiles and stage list are gone.
- **Placement:** "Ready to place" and "Placements from this drive" panels with their counts as figures; revoking opens a reason row under the placement instead of squeezing into the cell.

### 3.20 Central Drives, Super Admin (2026-12-02)
- **Page** (CSS "Central Drives", `cd-*`): `DashHeader` with Post drive → four-tile `KpiStrip` → the list beside the detail. List and detail stack when the **page** (container `cdpage`) is under 1000px, not the screen, so the detail never gets squeezed beside the open sidebar; the Back to list button shows only while stacked, and choosing a drive scrolls to the detail only when it is actually below the list.
- **List:** one card: search, status and department selects, next-stage date range, an "n of m drives" line with Clear; each drive is a row (letter tile, company, role · package, an Open/Closed dot, applications and next stage, department codes with a status-coloured dot, the master status only when not published). The selected row is tinted with an accent edge.
- **Detail** (container `cdetail`): a summary card (logo letter, company over role, applications open/closed and master status badges, four fact tiles) → pill tabs on the navy (Overview, Departments, Stages & rules, Applications, Activity; counts in chips; full keyboard tab pattern kept) → panels. Overview: About the role (clamped description and requirements, skill chips), Eligibility and Logistics cards side by side from 640px, Links. Departments: a Master drive card (status, Publish / Archive / Cancel, the confirm form), the assigned-departments table (status with the deadline or cancellation reason under it, applied count, Extend / Cancel / Unassign that stack under 820px), and selectable department tiles to assign more. Stages & rules: numbered stages with Edit, switches for what departments may change (Editable/Locked), the package confirmation. Applications: the department table with View applicants. Activity: a timeline.
- **A central drive's applications page:** back link, the drive as the header with pills (applications, closing date), the CSV export in a bar, department tabs with counts (they keep the other filters), and one `dt-*` table card whose toolbar is a plain GET form; department folds into the student line so the table fits at 1024px with the sidebar open; paging keeps the filters.
- `.pkg-confirm` styles the package confirmation form wherever it appears.

### 3.21 Text that sits on the navy (2026-12-02)
- Anything outside a card on the page background is on the navy: a page header, a note above a list, a label. Give it `page-title` / `DashHeader`, or put it in an `.on-navy` container so it takes the on-navy text tokens. A bare heading or `var(--text-muted)` text there is dark on dark.
- **Never put a visible `<legend>` on a fieldset that is a card:** browsers draw the legend on the top border, which puts it outside the white card. Float it (`float: left; width: 100%`, then `clear: both` on the next element) as the Self Assessment questions do (`.mock-q-legend`), or use a heading with `role="group"` + `aria-labelledby`.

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

### 4.3a Demo-mode sign-in and the demo tour (2026-11-30)
- **Demo sign-in** (`features/demo/components/demo-sign-in.tsx`) replaces Clerk's widget inside the same auth shell. It deliberately reuses the shell's `cl-*` classes (`cl-card`, `cl-formFieldInput`, `cl-formButtonPrimary`) so it is styled exactly like Clerk's form and the skeleton hides as usual; the wrapper also carries `cl-signIn-start` so the form head stays visible. Below the form: a navy "Take the guided demo tour" link, then the demo accounts as bordered rows (name and email left, role and department right). The sign-up side shows a short demo-mode note.
- **Demo tour** (`/demo-tour`): a light page outside the app shell, max 1080px. An amber "Demo mode" badge and 34px title, then three role cards (role badge: student `badge-accent`, dept admin `badge-teal`, TPO `badge-gold`), the numbered walkthrough (each step a `.card` row with role, roadmap and Working / Preview badges and an outline "Open" button), and the roadmap status table. "TPO" stays upper case in running text.

### 4.4 Public Landing Page (guided tour, 2026-09-29; revised 2026-09-30)
Full reference: `docs/design/landing-page.md`. Design rules it adds:
- **Scope:** every style lives in `components/landing/landing.css` under `.lp`
  (the old `.landing-*` rules in `globals.css` are gone). Oxford tokens only.
- **Viewport-scaled sizing:** no fixed pixel lengths. Every size is
  `calc(N * var(--u))`, where `--u: clamp(1px, 100vw / 1440, 2px)` — 1px on
  a 1440px screen, larger on wider ones — so containers, type, spacing and
  panels grow with the screen instead of leaving empty sides. Hairlines
  (≤2px) stay fixed. Compact layouts (≤980px or ≤600px tall) reset `--u`
  to 1px and use readable type and 44px control targets. Shared `.btn`,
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
  stacked layout under reduced motion, ≤980px wide, or ≤600px tall.
  Compact profile captions stay in reading order and the illustration shows
  its completed state; count-ups show final values without waiting on scroll.
- **Compact navigation (≤980px):** menu button (44px circle, never shrinking)
  opening a full-height white panel under the header; page scroll locked and
  background controls inert while open. Compact navigation stays visible over
  dark chapters. At ≤380px the header access CTA moves into the menu; the hero
  still shows the same access action. Chapter links restore interactivity
  before scrolling and focusing the destination heading.
- **Tablet and landscape layouts:** screens ≥640px in compact mode retain
  two-column drive/role cards, four KPI columns, and a two-column profile
  illustration. Screenshots show their full frame at these widths; smaller
  phones keep the working-area crop and full-screen image link. Short windows
  use normal document flow instead of pinning content beyond the viewport.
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
  - Active Filter Pill (`.filter-pill.active`): Background `--accent`, text `#FFFFFF`, border-color `--accent`. On the navy canvas (outside surfaces) see §1.4d: glass inactive, white active.

### 5.3 Form Inputs & Fields (`.field`)
- **Stand-alone fields (`.input`, `.select`, `.textarea`, 2026-10-04):** had no styles before (no border, no fill). Now `padding: 8px 12px`, `--field-border` hairline, `8px` radius, white fill, `13px`; focus `--accent` border + `--focus-ring`.
- **Field Group (`.field`):** `margin-bottom: 16px`.
- **Label:** `12px`, `font-weight: 500`, `--text-secondary`, `margin-bottom: 6px`, `display: block`.
- **Input / Select / Textarea:** `width: 100%`, `padding: 10px 12px`, `border: 1px solid var(--field-border)`, `border-radius: 8px`, `font-size: 13px`, background `--surface-2`, `--text-primary`; placeholder `#A6A6A6`. Focus: border `--accent` + `--focus-ring`.
- **Keyboard focus (everything else):** global `:focus-visible` outline `2px solid rgba(0,33,71,.45)`, offset `2px`.
- **Field Row (`.field-row`):** Grid 2-column layout (`grid-template-columns: 1fr 1fr; gap: 14px`).
- **Tag Input (`.tag-input`):** Flex wrap, `gap: 6px`, `padding: 8px`, `border: 0.5px solid var(--border-strong)`, `border-radius: 8px`.
  - Tag Chip (`.tag`): Background `--surface-1`, `padding: 3px 10px`, `border-radius: 8px`, `12px` font with remove handle `i`.

### 5.6 Glowing Border (`.glow-border`) — narrow, opt-in exception (2026-10-01, revised)
A Google-style glowing border in CampusHire's own colours: a thin multicolour ring whose colours travel around the edge, plus a soft blurred bloom of the same colours. It is for a **few prominent actions only** and is opt-in: no global selector changes `.btn`, `.card` or any border.
- **Layers (both decorative, `pointer-events: none`, no DOM, no accessibility noise):**
  - `::before` is the sharp ring (`--glow-ring-width` 1.5px), masked to the perimeter and laid over the element's own 1px border. That border stays as the fallback where `mask-composite` is unsupported.
  - `::after` is the bloom. The gradient is painted in an element-sized content box, blurred (`--glow-bloom-blur` 8px) into a `--glow-bloom-spread` (26px) margin, and the element's own area is then masked away. The colour glows around the pill but never tints its face.
  - The doubled `.glow-border.glow-border` selector keeps third-party styles (Clerk's button pseudo-elements) from overriding the layers.
- **Palette: Gemini (blue, violet, rose), one `--glow-stops` list per variant, tuned per surface.**
  - Light pages (the default) use deeper colours: #3B7BF6, #8B5CF6, #E0587A. The ring is 2px. Bloom opacity is .7 at rest and .9 on hover.
  - `.glow-border--dark` uses the softer originals: #4F8DFD, #9B72F2, #D96570. The ring is 1.5px. Bloom opacity is .6 at rest.
  - The owner rejected blue-and-gold and the "Oxford aurora" palettes.
- **Two looks, chosen by motion:**
  - **Still elements** (signed-in Apply and Publish Drive) show the **full Gemini ring**. A frozen streak would read as a broken border.
  - **Moving elements** (`.glow-border--spin`, landing and sign-in only) show the **Gemini comet**: one streak whose tail runs blue → violet → rose into a **bright white head** (the shine), with the rest of the edge clear. It turns once every 6s, linearly.
- **Modifiers:**
  - `.glow-border--comet` marks **secondary highlights**: a shorter tail and a quieter bloom (.5, or .45 on dark), so main actions stay the strongest glow.
  - `.glow-border--google` swaps in Google's four brand colours as a full ring. It is used **only** on Clerk's "Continue with Google" button, never on CampusHire's own actions.
- **States:**
  - Hover/focus: full ring and a brighter bloom.
  - Disabled (including loading-disabled): no colour and no spin, so the control never looks available.
  - Reduced motion: no spin or transitions.
  - Forced colours: both layers removed.
  - Keyboard focus keeps the global `:focus-visible` outline (or the auth ring); glow is never the focus indicator.
- **Approved placements:**
  - **Main, Gemini comet:** the landing hero "Explore CampusHire", the closing "Get started" / "Go to dashboard", and the sign-in/sign-up "Continue".
  - **Main, still ring:** the student Apply buttons (only when applying is available) and "Publish Drive".
  - **Secondary, short comet:** the landing nav "Login" / "Go to dashboard", the hero "Student login" / "Go to dashboard", and the sign-in tile's "Create Account" / "Sign In" (on navy, so `--dark`).
  - **Google ring:** "Continue with Google".
- **Excluded:** tables, roster rows, KPI tiles and lists of cards; inputs, filters and navigation; delete, reject, ban, waive and warning actions; status, eligibility and ban badges. Pill shapes only. At most one glowing element per section, and a few per screen.
- **Rollback:** remove the class names and the `/* Glowing border */` block in `globals.css`. Component styles are untouched.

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

### 8.16 Responsive & Accessibility Patterns (UI audit, 2026-10-01)

Arrangement adapts to the width available; colours, type scale and actions do not change.

- **Tokens.** `--text-muted` is `#6B6B6B` (≥ 4.5:1 on every surface) and is for readable secondary/hint text. `--text-faint` (`#8C8C8C`) is only for decorative or disabled marks, never information. `--accent-surface` (= `--accent-light`) is the background of a selected filter. `components/ui/__tests__/accessibility-tokens.test.tsx` fails if a text token drops below 4.5:1.
- **Grids.** Auto-fit/auto-fill grids use `minmax(min(100%, Npx), 1fr)` so a track is never wider than its column at 320px.
- **Section menu beside content** (student profile, settings): `.profile-page` is a container (`container: profile`). Below 720px of content width the side menu is replaced by a labelled `<select>` (`.profile-section-picker`). `.settings-layout` / `.settings-nav` / `.settings-content` turn the side menu into wrapping pills under 860px. No fixed-width content panes.
- **Toolbars.** `.toolbar` / `.toolbar-group` / `.toolbar-label` / `.toolbar-search` / `.toolbar-end` wrap filters and actions. On phones the search field takes its own row. Selected filter buttons carry `aria-pressed`, and a "Clear filters" action appears when any filter is set.
- **Identity card on Student Drives**: `.drive-identity*`. On phones the actions become a full-width, 44px row under the avatar and details.
- **List → detail** (central drives): `.master-detail-grid` stacks below 1024px. Selecting a drive scrolls to the details, and `.master-detail-back` ("Back to drives list") appears only when stacked. The selected row has `aria-current`.
- **Dialogs.** `DialogContent` is a frame bounded by `100dvh − 24px` with a scrolling `.dialog-body` (long values wrap) and a 44px close control outside the scroll. `DialogTitle` reserves room for it. `AlertDialog` is a Radix modal with `role="alertdialog"`: focus starts on Cancel, the backdrop does not dismiss, and an async action keeps it open with a pending label. The student application card is a Radix modal too (focus trapped and returned to Apply, cannot close while submitting); under 640px tall or 480px wide the whole card scrolls.
- **Forms.** Every visible label has `htmlFor`, and the custom controls (`DatePicker`, `UrlField`, `SkillPicker`, `TagInput`) take an `id`. Grouped choices use `role="group"` + `aria-labelledby` with `aria-pressed` buttons. Hints and errors are tied with `aria-describedby`. Controls use 16px text on phones (no iOS focus zoom), and `.btn` labels may wrap on phones.
- **Unsaved edits.** `useUnsavedChangesGuard(isDirty)` (`components/shared/use-unsaved-changes-guard.ts`) asks before a reload, an in-app link or browser Back while edits are unsaved. The profile keeps every opened section mounted, so switching sections never drops a draft, and marks dirty sections ("● unsaved"). Settings pages use the same guard.
- **Avatars.** `ProfileAvatar` falls back to initials at a fixed size for a missing, expired or unreadable photo (no broken-image marker).
- **Pagination.** A `<nav aria-label="Pagination">` with a labelled page-size select, a live "Showing … , page X of Y" summary, and 44px Previous/Next on phones.
- **Route sections** (department drive workspace) are links with `aria-current="page"` in a labelled `<nav>`, not a half tab widget. A link is never wrapped around a button.
- **Phone filter panel** (owner's request, 2026-10-01): `FilterSheet` (`components/shared/filter-sheet.tsx`). Below 640px a table's inline filters (wrapped in `.filters-inline`) are replaced by a "Filters" button with an active-count badge. It slides the page aside and opens a right-side panel. Filters are chosen as a draft and nothing changes until "Apply filters", which sets them all at once and closes the panel; Close/Escape discards the draft. Search, Export and "Clear filters" stay visible. Used on the Super Admin directory, department roster, department drive list, drive students and central drives. Each screen declares its filters as `FilterFieldConfig[]` (choice, multi, select, toggle, date, number).
- **Focus return.** Every dialog returns focus to whatever opened it (`useReturnFocus` in `components/ui/dialog.tsx`), including dialogs opened from code rather than a Radix trigger.
- **Real tabs vs filters.** A widget announced as tabs implements the whole pattern: one tab stop, Arrow/Home/End keys, `aria-controls` (central drive detail). Category filters are `aria-pressed` buttons in a labelled group, not tabs (notifications).
- **Layout glide budget.** Tables with more than 150 rows glide as a whole (the wrapper), not row by row (`MAX_GLIDING_ROWS` in `layout-glide.ts`). Measured at 390px with 600 rows, per-row gliding tripled the 95th-percentile frame time. Reduced motion switched on mid-glide settles everything at once.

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
