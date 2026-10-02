# CampusHire sidebar and top navigation redesign

Prepared: 2 October 2026. Status: implementation and verification plan; redesign not yet implemented or tested.
Project: `E:\placement cell\CampusHire`.

## 1. Outcome and scope

Use a 56px icon dock by default on every screen at least 768px wide. Let the user expand it to the existing 260px sidebar and remember their explicit choice. On phones, replace the left-opening drawer with a full-width navigation panel that opens downward from the black top bezel. Keep the current black chassis, gold accents, rounded page canvas, role-specific navigation, search, notifications, Settings, and account controls.

This plan covers the authenticated shell for Student, Department Admin, and Super Admin. It does not redesign the public landing page, authentication screens, page-specific toolbars, tables, or Filters panels. Those remain regression-test targets because sidebar expansion changes the space available to them.

## 2. Required responsive behavior

| Viewport width | Initial state without a valid saved choice | Expanded state | Remembered choice |
| --- | --- | --- | --- |
| 1280px and above | 56px icon dock | 260px sidebar in the page layout | Yes |
| 1024–1279px | 56px icon dock | 260px sidebar in the page layout | Yes |
| 768–1023px | 56px icon dock | 260px sidebar in the page layout | Yes; remove the current tablet drawer exception |
| Below 768px | Top bar with menu, CampusHire brand, and notifications; no side rail | Full-width modal navigation panel opening from the top | Panel always starts closed; desktop/tablet preference is preserved |

**Implementation assumption:** expansion on tablets happens in place, just as it does on larger screens. This is the most direct interpretation of the requested common behavior for all three non-phone ranges. At 768px, a 260px sidebar leaves approximately 508px before bezel and page padding. The page must rearrange for that available width; do not scale the application down or automatically force the sidebar closed.

The layout breakpoint remains exactly 768px. Width controls navigation mode, not device labels: an 844 × 390 phone in landscape uses the sidebar under this rule.

## 3. Existing implementation and files to change

These findings come from reading the current source, rather than new browser testing.

| File relative to project root | Current responsibility | Planned change |
| --- | --- | --- |
| `components/shared/app-shell.tsx` | Preference storage, responsive mode, shell composition, unread count, layout glide | Default to collapsed; replace the 1024px compact rule with phone-only behavior; allow expansion from 768px; close phone navigation when entering sidebar mode |
| `components/shared/sidebar.tsx` | Dock and expanded layers, focus handover, account controls, search, spring width | Remove tablet-specific restrictions or make `canExpand` consistently true whenever visible; preserve layer inertness and focus handover |
| `components/shared/mobile-nav.tsx` | Phone bar and Radix modal drawer, role navigation, route closure, focus restoration | Phone-only top panel, integrated bezel header, short-height scrolling, reliable open/close and focus handling |
| `app/globals.css` | Black frame, canvas, phone targets, safe areas, drawer animations | Top-panel geometry and downward reveal; update comments, safe areas, responsive rules and reduced-motion behavior |
| `components/shared/nav-config.ts` | Shared role groups, routes, active matching, Settings routes | Reuse as the single navigation source; change only if required for semantic labels |
| `components/shared/dock-geometry.ts` | 56px/260px geometry, dock spring constants and capsule measurements | Retain widths and current motion contract; verify tablet hover/focus capsule clearance |
| `components/shared/sidebar-morph.ts`, `spring-driver.ts`, `layout-glide.ts` | Existing sidebar animation and canvas reflow | Reuse; verify interrupted transitions and reduced motion before modifying |
| `components/shared/use-unsaved-changes-guard.ts` | Protects dirty forms on link navigation | Preserve; test menu links and search navigation against it |
| `components/shared/__tests__/` | Existing navigation, dock, spring, Filters and unsaved-change tests | Add focused preference/mode tests; retain current regression coverage |
| `context/ui-context.md`, `context/progress-tracker.md` | Current design contract and implementation status | Update after implementation with the final behavior and actual evidence |

The standalone Vite prototype in `campushire_frontend/` is not the active Next.js shell targeted by this plan.

## 4. Preference and responsive state contract

Keep the existing storage key, `campushire.sidebar.collapsed`, to preserve user choices. Valid values are `1` for docked and `0` for expanded. Missing, invalid, or inaccessible storage defaults to docked on all non-phone widths. A previously saved expanded preference still opens expanded; the new default applies when no valid preference exists.

Use separate state for the persistent sidebar preference and transient phone panel visibility. Opening or closing the phone panel must never write the sidebar preference. Resizing must never write a new preference. Persist only an explicit sidebar expand/collapse action.

Recommended state structure:

```text
collapsed: true initially; resolve from valid saved preference after mount
isPhone: viewport < 768px, maintained with matchMedia
phoneNavOpen: false initially; close when viewport becomes >= 768px
preferenceResolved: false until storage has been read
animate: enabled after the resolved state has committed
```

Avoid deriving the default from `window.innerWidth < 1280`. Avoid passing `compact || collapsed` to the sidebar. When visible at 768px or above, it should receive the actual remembered collapsed state and allow expansion.

Keep server rendering and the first client render consistent. Do not access browser storage during server rendering. Use a docked initial render; apply a stored expanded choice without a spring animation, then enable motion for user interactions. Check first-paint behavior on both cold load and reload; do not claim zero layout shift merely because hydration succeeds.

Preference acceptance cases:

| Starting condition | Expected result |
| --- | --- |
| No key at 768, 900, 1024, 1279, 1280, or 1366px | Docked |
| Saved `0` at any non-phone width | Expanded |
| Saved `1` at any non-phone width | Docked |
| Saved empty string or unexpected value | Docked; no crash |
| Storage read/write throws | Navigation still works; default docked or retain current in-memory toggle |
| Expand at 900px, refresh, then resize to 1366px | Expanded throughout |
| Collapse at 1366px, refresh, then resize to 768px | Docked throughout |
| Expand, resize below 768px, open/close panel, resize back | Expanded preference restored; panel closed |

The preference remains browser/origin-specific, as it is today. Account-level syncing and separate preferences for each role are outside scope.

## 5. Phone visual and interaction specification

### Closed state

Retain the compact black top bar and its existing 52px content height. Add top safe-area space on supported devices. Keep menu at the left, the CampusHire mark/name centered within the available middle area, and notifications at the right. The white rounded canvas begins immediately below the black bezel. Controls use at least 44 × 44px touch targets.

### Open state: the bezel becomes the navigation area

Render one black, full-width panel anchored to the viewport top with rounded lower corners. Its top row visually replaces the closed bar: close control, brand, and an optional notification link with the same unread state. Under that row, show navigation search, grouped role links, and account/Settings/Log out controls. The panel should look like the existing black bezel extending downward, using the same surface and accents; remove the narrow left-side sheet silhouette and sideways motion.

Use a modal overlay rather than pushing the page down. The canvas keeps its size and scroll position beneath the dim backdrop. This provides the bezel expansion appearance while keeping phone navigation usable on short screens. Do not shrink, zoom, or transform the entire page to make the menu fit.

Suggested geometry to implement and tune during visual review:

```css
/* Illustrative geometry; integrate with existing classes and design tokens. */
.phone-nav-panel {
  position: fixed;
  inset: 0 0 auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 88vh; /* fallback */
  max-height: 88dvh;
  min-height: 0;
  overflow: hidden;
  background: #000;
  border-radius: 0 0 20px 20px;
  padding-top: env(safe-area-inset-top);
  padding-inline: max(6px, env(safe-area-inset-left))
                  max(6px, env(safe-area-inset-right));
}
```

Treat the height cap as including padding and borders. The header stays reachable and navigation content scrolls independently. At unusually short visual viewport heights or with a software keyboard open, let search, links and footer share a scrollable body if fixed header/search/footer heights would leave no usable navigation area. Settings and Log out must always be reachable. Preserve a visible backdrop region when practical; Escape and close control remain available even when the panel needs almost the whole viewport.

Use `dvh` with a fallback, then test with an actual software keyboard. If browser keyboard behavior still covers controls, consider a scoped `visualViewport` height measurement with resize/scroll listener cleanup. Do not add that complexity unless browser evidence requires it.

### Motion

Replace horizontal `translateX` drawer keyframes with a downward opening motion. Keep the top edge visually attached to the bezel: animate a vertical reveal/clip of the panel, optionally with a small upward-to-rest translation of its inner content. Avoid translating the whole black surface far off-screen, which would look like a detached sheet. Do not use `scaleY` on text or icons.

Start with the existing timing: about 260ms to open, 180ms to close, and a short backdrop fade. Maintain Radix `data-state` exit behavior. Rapid open/close must settle correctly. Reduced-motion mode opens and closes immediately without slide/reveal animation. Preserve the existing sidebar spring rather than replacing desktop motion as part of this change.

## 6. Accessibility, routing and focus

- Retain the existing Radix Dialog primitives for the phone modal, with a title and description. Give the menu button an accessible name, expanded state, and a stable relationship to panel content where appropriate.
- Opening transfers focus to the close button or title area, not automatically to the search input; avoid opening the software keyboard just by opening navigation.
- While open, Tab and Shift+Tab stay inside the panel. The underlying header and page must be inert through the modal behavior; an apparently visible duplicate header must not become an extra tab stop.
- Escape, close control, and backdrop activation close the panel. Touch dragging inside its scroll area must not be mistaken for a backdrop tap.
- Return focus to the menu button on ordinary dismissal. When closing because the viewport becomes non-phone, focus a visible sidebar control if the old focused element was inside the removed panel. Do not steal focus from unrelated page controls during resize.
- Existing sidebar expand/collapse focus handover must work on tablets as well as desktops. Hidden dock/expanded layers stay inert, and icon links retain accessible labels and keyboard-reachable explanations.
- Keep role labels, active-page state, unread notification badges, search results, Settings, and Log out. Long names and labels must wrap or truncate without hiding controls.
- For normal accepted route navigation, close after the destination changes; for the current-page link, close immediately. Keep pending-route feedback visible while navigation is in progress. If navigation fails or is cancelled by the unsaved-changes guard, preserve the menu and form draft.
- Audit the current search Enter handler: it calls `router.push` directly and closes immediately. A direct router call may bypass the document click guard. Implement Enter through the same guarded link/navigation path as clicking a result. Test cancel and accept outcomes explicitly.
- Close/reset menu search only according to a documented choice; recommended behavior is a fresh query when reopening, consistent with unmounting modal content.
- Keep authorization enforced by existing server checks. Reusing role-specific navigation must not create cross-role links or treat hidden links as permission enforcement.

## 7. Implementation sequence

1. **Capture the baseline.** Record working-tree changes and preserve unrelated edits. Read `CLAUDE.md` and core context. Inspect role layouts using AppShell, navigation configuration, shell CSS, animation ownership, and unsaved-change behavior. Capture current dock/sidebar/phone screenshots for all roles.
2. **Define the state contract.** Extract a small pure storage-value resolver if it makes preference tests clear. Replace the tablet compact branch with a phone breakpoint. Keep one persistent preference across non-phone widths. Ensure initial state is docked and invalid storage is handled explicitly.
3. **Enable tablet expansion.** Reuse 56px/260px sidebar geometry and existing morph/focus logic at every non-phone width. Remove obsolete tablet drawer branches and comments. Verify content-container responsiveness with the actual smaller canvas.
4. **Build the top phone panel.** Change the modal placement/width, header integration, safe areas, body scrolling and footer arrangement. Keep the current Radix foundation and shared navigation configuration.
5. **Update motion and focus.** Add downward reveal styling, retain exit mounting behavior, handle reduced motion, preserve close focus, and handle a phone-to-sidebar resize while open.
6. **Verify guarded routing.** Exercise links, current-page links, search Enter, Settings and notifications on dirty forms. Fix menu navigation bypasses within the shell scope before sign-off.
7. **Run focused checks and browser review.** Follow the matrix below. Resolve defects before capturing final evidence.
8. **Run project checks.** Run the complete unit suite, type checking, applicable linting and production build. Stop the development server before building against the same `.next` directory.
9. **Update current documentation.** Update the responsive navigation section of `context/ui-context.md` and add implementation/testing evidence to `context/progress-tracker.md`. Record any page layout changes caused by tablet expansion.

## 8. Automated checks

Add meaningful tests for storage parsing, default collapsed behavior, the 768px mode boundary, preservation of preference across phone mode, and closing transient phone state when leaving it. Test actual interactions in a browser for focus, layout, animation and scroll; static markup tests cannot establish these behaviors.

Retain and run existing `nav-config`, dock geometry, spring driver, Filters, and unsaved-change tests. Mock unread-count actions and Clerk/browser dependencies in isolated component tests. Unit tests must not contact Clerk, Neon or Blob.

Current repository verification commands:

```powershell
npm run test
npx tsc --noEmit
npm run lint
# Stop the development server before the next command.
npm run build
```

The repository currently defines lint as `next lint`. Verify that command works with the installed Next.js/ESLint configuration; if it fails because the lint runner is incompatible, record that tooling limitation and use a verified ESLint invocation compatible with the repository. Never report a failed lint command as a pass.

No Playwright or React Testing Library dependency is declared in the inspected `package.json`. Use available browser tooling for the manual matrix; add an automated browser harness only as a deliberate implementation choice, with its setup documented. Do not assume the current Vitest configuration provides a DOM environment.

## 9. Browser test setup and viewport matrix

Use the isolated test database via `npm run dev:test` (`scripts/dev-test-db.mjs`), with authorized test accounts for all three roles. Keep one Next.js process using `.next`. Do not expose environment secrets in screenshots or reports, run database resets, or modify production records for navigation testing. Use existing safe test data for routine page review.

| Viewport | Coverage |
| --- | --- |
| 320 × 640 | Phone panel on every role; all routes; longest labels; search; scroll; footer reachability; dialogs; Filters |
| 390 × 844 | Phone open/close; keyboard; dirty forms; notification/account flows; full page regression |
| 844 × 390 | Sidebar mode because width exceeds 768px; dock and expanded; short-height sidebar scrolling; dialogs and Apply card |
| 767 × 1024 and 768 × 1024 | Exact phone/sidebar boundary; open-panel resize; tablet expansion and saved preference |
| 900 × 700 | Tablet/small-laptop dock and expanded; especially dense Super Admin pages |
| 1023 × 768 and 1024 × 768 | Confirm the old tablet exception is gone; both widths expand in place |
| 1279 × 768 and 1280 × 768 | Confirm no new default-state change at 1280px |
| 1366 × 768 | Desktop dock default, remembered expanded state, focus order and sidebar motion |
| 390 × 320 | Deliberately short phone viewport; top panel and footer scrolling under extreme height constraints |

Repeat the key phone and tablet cases in Chromium, Firefox, and Safari/WebKit where tooling is available. Test touch and keyboard, 200% zoom, reduced motion, and restricted storage. Use a real iPhone and Android device if available, especially for keyboard, safe-area and browser-toolbar behavior. Otherwise mark those checks as untested; emulation is not physical-device evidence.

## 10. Manual test cases and expected results

| ID | Procedure | Pass condition |
| --- | --- | --- |
| NAV-01 | Remove only the sidebar preference key; cold-load each non-phone width | 56px dock on every width; no hydration errors or unwanted initial spring |
| NAV-02 | Expand/collapse, reload, route-change and resize across all non-phone boundaries | Choice persists and widths remain 260px/56px; no tablet modal |
| NAV-03 | Resize a saved expanded sidebar to phone and back | Phone rail absent; preference preserved; sidebar returns expanded |
| NAV-04 | Open phone menu at 320px and 390px | Full-width black bezel panel reveals downward; no sideways sheet or page scaling |
| NAV-05 | Close with X, Escape, backdrop; reopen and cycle keyboard focus | Focus trapped while open; ordinary close restores menu focus; page cannot be activated underneath |
| NAV-06 | Open on phone, focus a menu item, resize to 768px | Modal/backdrop/scroll lock removed; focus is usable on a visible control; no stale open state |
| NAV-07 | Follow current/different route links, Settings, notification shortcut and search result | Correct role destination/active state; accepted navigation closes; pending and failed navigation stay understandable |
| NAV-08 | Dirty a form; navigate by menu click and search Enter; cancel then accept | Cancel retains draft and location; accepted navigation leaves and closes; no guard bypass |
| NAV-09 | Scroll longest role menu; open keyboard in search; use short viewport | Close, search, results, Settings and Log out remain reachable; no background scroll leakage |
| NAV-10 | Toggle rapidly; change routes during motion; enable reduced motion | No stranded animation layers, duplicate interactive navigation or clipped content; immediate reduced-motion transitions |
| NAV-11 | Use long account name, missing avatar, zero/many unread notifications and no search matches | Clear fallbacks, correct accessible names/badges and empty state; no broken image/layout |
| NAV-12 | Review every reachable route for every role with dock and expanded sidebar | No unintended horizontal page overflow, clipped actions, cramped fields, broken dialogs or inaccessible tables |
| NAV-13 | Phone table: open Filters, select values, Apply; then open navigation | Filters still work below 640px; values retained; no overlay/focus/scroll conflict |
| NAV-14 | Dense 600-row roster at 390 × 844; repeat menu open/close and filtering | No visible interaction regression; record measured results against a fresh same-environment baseline |
| NAV-15 | Complete safe account/Log out tests with test accounts | Existing role label, Settings behavior and sign-out redirect preserved |

Use `nav-config.ts` as the route inventory and expand the result table to one row per tested route and role. Check student profile, drives, application details/Apply card; department roster, import, drives and recruitment; Super Admin departments, accounts, students, reports, settings and audit pages wherever present. Include notification and shared routes.

Expanded tablet width is the main layout risk. Use the actual canvas/container width for dense-page decisions where existing viewport-only layouts break. Do not conceal overflow by globally adding `overflow-x: hidden`; preserve deliberate horizontal scrolling inside tables. Never resize the entire application with CSS scale or browser zoom to claim a pass.

## 11. Evidence and completion criteria

Record each result as Pass, Fail, Blocked or Not tested, with role, route, viewport, browser, date and relevant screenshot. Capture closed/open phone navigation and dock/expanded sidebar for every role. Include focus/keyboard notes, storage values before/after resize, and commands with actual exit status. Treat the user's earlier screen-test account as historical background, not proof that this redesign passes.

Implementation is complete only when:

- All non-phone widths default to dock without a valid preference, allow expansion, and restore explicit saved choices.
- Tablet expansion takes place in the layout and affected pages remain usable.
- Phone navigation opens from the top as an integrated black bezel panel, with all controls reachable.
- Focus, backdrop, Escape, dirty-form protection, role links, unread state, safe areas and reduced motion satisfy the cases above.
- Required automated/project checks pass, or tooling limitations are explicitly documented with evidence and remaining work.
- No unresolved navigation or responsive-layout defect remains in tested scope; untested physical devices are clearly listed.
- Current design/progress docs describe the delivered behavior and the exact testing coverage.

## 12. Rollback and delivery notes

Keep this redesign in a focused change set. If it regresses navigation, restore only the shell, sidebar, mobile navigation and related CSS changes from the pre-change revision; preserve unrelated working-tree edits. The existing storage key remains compatible, so rollback does not require clearing user data or changing database schema.

Deliver the final change summary with files changed, screenshots, actual test results and any remaining device coverage gaps. This document authorizes a concrete implementation approach for later work; creating this plan does not mean the redesign or its tests have already been performed.
