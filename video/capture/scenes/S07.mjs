// S07 · Target roles. Shots from video/campushire-video-script.md §5.
// DRAFT: routes and roles are set; each run() is a first pass (hold + gentle
// scroll). The scene's own session replaces it with the real interactions
// after looking at the page, using the pacing in PRODUCTION.md §4.

export const SHOTS = {
  "learning-path-roles": {
    role: "student",
    start: "/student-dashboard/learning-path",
    note: "Switch the Target role dropdown across 3 roles; '% of requirements met' changes; met/unmet list.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
  "ai-analyzer": {
    role: "student",
    start: "/student-dashboard/ai-analyzer",
    note: "Fallback/extra: profile summary with sources.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
};
