# CampusHire: detailed UI and motion review

Reviewed: 30 September 2026  
Live site: `http://localhost:3001/`  
Views checked: desktop around 1101 × 874 and 1280 × 720; phones at 375 × 812 and 320 × 700. I also opened the public sign-in and sign-up pages.  
Scope: public experience only; dashboards behind login were not reviewed.

## Summary

The landing page has a strong first screen and a clear student-to-placement-cell story. The main issues are concentrated in the scroll-led presentation and narrow-phone layouts. Several details that should explain the product become unreadable or visually disconnected, while the 32-second introduction video loses important content at phone width. The page is also very long for the amount of distinct information shown.

### Important correction to the earlier review

I retested the current build. The desktop **How it works** navigation link now updates the URL to `#how-it-works` and scrolls to that section. The **Explore CampusHire** hero button now goes to `#students`. The earlier report called both broken; those findings are no longer current and have been removed.

## High priority: visible breakage

### 1. Introduction video is cropped on narrow phones

**Where:** Watch introduction / first-visit intro, tested at 320 px wide.  
**Observed:** The full-screen video fills the portrait viewport by cropping its wide frame. In the sign-up scene, the form and part of the title sit outside the right edge; only fragments of the on-video message are visible. Playback controls and Skip remain visible, but much of the story cannot be understood.  
**Impact:** A visitor who opens the intro receives an incomplete product explanation. The first-visit auto intro can make this the first screen a new visitor sees.  
**Recommendation:** Use a portrait cut or mobile-specific framing for the video. If that is unavailable, letterbox the full frame and add readable captions outside the video. Check every scene at 320 and 375 px, especially any scene with text or interface mockups near the frame edges.

### 2. Application timeline labels run into each other on phones

**Where:** “Know exactly where every application stands,” under the application screenshot.  
**Observed:** Five stages are squeezed into one row. At 375 px, **Shortlisted** and **Technical** touch. At 320 px, **AppliedShortlistedTechnical** reads as one continuous string beneath the progress dots. The labels use about 10 px text.  
**Impact:** The timeline is the main explanation of round tracking, but the stage names are difficult to distinguish.  
**Recommendation:** On narrow screens use a vertical timeline, a horizontally scrollable row with deliberate minimum stage widths, or a two-line label arrangement. Increase label size and spacing; keep the connecting line aligned with the dots.

### 3. Mobile menu does not isolate the page behind it

**Where:** Hamburger menu at 375 px.  
**Observed:** The menu opens as a short panel below the header while the underlying page remains visible. Scrolling with the menu open moved the page behind it by one full phone viewport (812 px), with the menu still in place.  
**Impact:** Visitors can lose their reading position and the menu appears disconnected from the page it controls.  
**Recommendation:** Use a full-height menu or backdrop and lock background scrolling while it is open. Keep the menu itself scrollable if its content exceeds the viewport, then restore the original page position on close.

## Medium priority: scroll story and visual hierarchy

### 4. Scroll scenes require too much travel for the amount of new information

**Where:** Throughout the landing page, especially the pinned student and drive-management scenes.  
**Observed:** At a desktop size around 1101 × 874, the page measured roughly 28,600 px high (about 33 screen heights). The student chapter alone was about 10,700 px, and How it works about 7,000 px. At 375 × 812, the page was roughly 17,500 px (about 22 screens). Several stretches keep nearly the same heading or mockup visible while one chip, sentence, or stage changes.  
**Impact:** Visitors have to scroll a long way to reach administrator information and the final role choices. The animation starts to feel like friction rather than explanation.  
**Recommendation:** Shorten pinned durations, group related changes into fewer scenes, and allow direct chapter jumps. A useful target is for each viewport of scrolling to reveal a meaningful new idea. Recheck the complete page with a trackpad, mouse wheel, keyboard, and touch scroll.

### 5. Text crossfade leaves competing phrases on the same line

**Where:** Desktop “Track every round” scene, as the application reaches Selected.  
**Observed:** At an intermediate scroll position, **Selected.** appears over the fading **Know exactly where you stand.** phrase. The ghost text remains legible enough to look like an accidental overlap rather than a clean replacement.  
**Impact:** The key outcome of the sequence is harder to read, especially when the visitor stops scrolling in the transition.  
**Recommendation:** Give outgoing and incoming phrases separate layout slots, or fully fade/translate the old phrase before the new one enters. Inspect several stationary positions through the whole scroll range, not only the start and end frames.

### 6. Faded content in Smart discovery can look missing

**Where:** Desktop “The right opportunities, without the noise.”  
**Observed:** The dashboard and non-highlighted drive cards fade to near-white while the eligibility and relevance pills remain. At some scroll positions, most of the screen appears blank, and light cards are difficult to distinguish from the page background.  
**Impact:** The product visual looks as if it has not loaded; viewers cannot compare eligible and ineligible examples.  
**Recommendation:** Keep a visible base layer for the dashboard and cards. Dim secondary cards only enough to direct attention, while retaining borders, labels, and context. Shorten any fully faded interval.

### 7. Product screenshots are too small to carry the explanation

**Where:** Student profile, application review, institutional reports, drive workspace, and the six-image mobile gallery in How it works.  
**Observed:** The desktop screenshots have dense interface text inside a relatively small frame. On phones, the desktop-shaped screenshots shrink or crop inside black frames; form fields, report labels, and table rows are not readable. The mobile gallery repeats several similarly framed screenshots in sequence.  
**Impact:** The page asks visitors to trust the interface but makes its details difficult to inspect. Repetition adds length without adding much usable information.  
**Recommendation:** Use mobile-specific crops focused on one feature, enlarge the relevant area, and pair each image with a short caption that states the takeaway. Consider a tap-to-enlarge option for genuine product screenshots. Remove near-duplicate images.

### 8. Mobile sections have conspicuous empty intervals

**Where:** Between the profile chips and Smart discovery; after the institutional overview screenshot; around several story handoffs.  
**Observed:** At 375 px, the profile output chips end roughly 150 px before the next section label. In the placement-cell sequence, one view showed the dashboard frame ending near the top of the screen with the rest of the viewport mostly empty.  
**Impact:** Related content feels disconnected, and the already long mobile page feels longer.  
**Recommendation:** Tune vertical padding and scene heights specifically for narrow screens. Treat the static mobile presentation as its own layout, with tighter section transitions than the desktop pinned story.

### 9. The drive funnel breaks its reading order on mobile

**Where:** “12 drives → 5 eligible → 3 relevant” in Smart discovery.  
**Observed:** At 375 px, the three pills wrap so the last stage drops below the first two. The arrow motif no longer reads as one continuous progression.  
**Impact:** The filtering idea takes more effort to understand than it should.  
**Recommendation:** Show the stages as a vertical three-step flow with arrows between rows, or make each stage narrower while preserving readable labels.

### 10. The department comparison is too compressed on mobile

**Where:** Black “Student → Placement cell” transition.  
**Observed:** Six department columns (COMP, IT, EXTC, CHEM, MECH, INSTRU) and percentages fit across a 375 px phone. The dot groups and labels become very small, and the percentages have little room.  
**Impact:** This is a key visual bridge from one student to the whole institution, but its data is hard to scan on a phone.  
**Recommendation:** Use two rows of three departments, a horizontal scroll with clear affordance, or a simple ranked bar chart at phone widths.

### 11. The desktop chapter progress rail is difficult to discover and target

**Where:** Small dots along the right edge of the desktop landing page.  
**Observed:** The dots are about 7 px wide; their chapter labels appear only on hover or keyboard focus. Without interacting, the dots do not clearly read as navigation.  
**Impact:** A useful way to skip the long page is easy to miss and difficult to click precisely.  
**Recommendation:** Increase the actual clickable area and reveal a short persistent label for the active chapter. Keep the top navigation as the primary jump control.

## Lower priority: polish and clarity

### 12. Inactive labels and illustrative captions are easy to overlook

**Where:** Seven-step drive progress line, drive eligibility tags, small captions below screenshots.  
**Observed:** Several labels are 10–12.5 px and deliberately faded. On the light grid background, inactive steps can resemble disabled content. Captions such as the note that drive cards are illustrative are visually separated from the evidence they qualify.  
**Impact:** Visitors may miss status distinctions or mistake illustrative numbers and cards for live data.  
**Recommendation:** Raise the minimum text size for information that matters, maintain readable contrast even for inactive states, and put the illustrative note close to the relevant visual. Use opacity changes for emphasis, not to hide explanatory information.

### 13. First-visit intro adds a long entry step

**Where:** Full-screen introduction.  
**Observed:** The video lasts about 32 seconds and can play before the landing page on a first visit. There is a visible skip control, but a visitor must either wait or actively dismiss the overlay before using the site.  
**Impact:** The page delays the straightforward tasks of understanding the product and reaching sign-in or sign-up. This is especially costly on mobile, where the video framing is currently cropped.  
**Recommendation:** Make the landing page the immediate default and keep the intro as an optional Watch action, or use a very short preview with an obvious path into the site.

## What works

- The hero communicates the platform purpose quickly on desktop and phone.
- The chapter structure gives the long story a clear student → placement cell → process order.
- The dark placement-cell bridge creates a useful change of pace.
- The mobile page switches the desktop pinned animations to a readable linear sequence.
- The current top navigation and Explore CampusHire action work when retested.
- The sign-in and sign-up forms loaded cleanly at 375 px; no obvious field clipping was seen in this public-state review.

## Recommended order

1. Fix phone video framing, phone timeline labels, and background scrolling behind the mobile menu.
2. Reduce scroll distance and clean up overlapping/faint transition states.
3. Rework mobile screenshots and data graphics so their main point remains legible.
4. Tighten mobile spacing and improve progress/caption readability.

## Review limits

This is a visual and interaction review of the public pages in a local development build. I did not log in, submit forms, measure loading performance, or verify behavior in other browsers or screen readers. The site appears to be under active development, so findings should be rechecked after the next UI change.
