// S11 · Industry trends. Shots from video/campushire-video-script.md §5.
// DRAFT: routes and roles are set; each run() is a first pass (hold + gentle
// scroll). The scene's own session replaces it with the real interactions
// after looking at the page, using the pacing in PRODUCTION.md §4.

export const SHOTS = {
  "skill-demand": {
    role: "tpo",
    start: "/super-admin-dashboard/skill-demand",
    note: "'containerisation (Docker/K8s)' → Docker 88% → Approve → Docker rising.",
    async run(rec) {
      await rec.hold(2000);
      await rec.scrollBy(300);
      await rec.hold(2000);
    },
  },
};
