// S12 · Predictions. Shots from video/campushire-video-script.md §5.
// DRAFT: routes and roles are set; each run() is a first pass (hold + gentle
// scroll). The scene's own session replaces it with the real interactions
// after looking at the page, using the pacing in PRODUCTION.md §4.

export const SHOTS = {
  "forecast": {
    role: "tpo",
    start: "/super-admin-dashboard/forecast",
    note: "Department ranges with uncertainty → model card vs baseline (1 s).",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
  "mentor-group": {
    role: "dept",
    start: "/admin-dashboard/interventions",
    note: "Create a 'Mentor group'.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
};
