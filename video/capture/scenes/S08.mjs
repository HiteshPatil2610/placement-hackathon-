// S08 · Learning path. Shots from video/campushire-video-script.md §5.
// DRAFT: routes and roles are set; each run() is a first pass (hold + gentle
// scroll). The scene's own session replaces it with the real interactions
// after looking at the page, using the pacing in PRODUCTION.md §4.

export const SHOTS = {
  "learning-path-steps": {
    role: "student",
    start: "/student-dashboard/learning-path",
    note: "Steps; highlight the SQL step and its evidence tag.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
};
