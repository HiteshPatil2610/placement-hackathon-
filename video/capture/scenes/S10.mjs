// S10 · Cohort skills (officer). Shots from video/campushire-video-script.md §5.
// DRAFT: routes and roles are set; each run() is a first pass (hold + gentle
// scroll). The scene's own session replaces it with the real interactions
// after looking at the page, using the pacing in PRODUCTION.md §4.

export const SHOTS = {
  "tpo-switch": {
    role: "student",
    start: "/demo-tour",
    note: "Switch to TPO via the demo tour (1 s).",
    // Starts on the demo tour itself: setup signs in first, then reopens /demo-tour.
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
  "interventions": {
    role: "dept",
    start: "/admin-dashboard/interventions",
    note: "Biggest cohort gaps → create 'SQL workshop' → before/after figures.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
};
