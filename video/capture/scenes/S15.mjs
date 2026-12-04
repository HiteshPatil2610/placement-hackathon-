// S15 Close (sequence S15_close).
// dash-student / dash-dept / dash-tpo: each role's dashboard, held, for the
//   three-way split (pre-cropped in Python; the cursor dot is parked off the crop).
// badge: Skill Graph → Java node → "Verified" in What supports it (close-up in the edit).
// approve: Approvals → AI recommendation → Approve.
// institutions: Institutions (separate college tenants), timed to "multi-tenant".
const park = (rec) => rec.cursorTo({ x: 1900, y: 1060 }, 10);

function dashboard(role, start) {
  return {
    role, start,
    async prepare(rec) { await park(rec); },
    async run(rec) { await rec.hold(16000); },
  };
}

export const SHOTS = {
  "dash-student": dashboard("student", "/student-dashboard"),
  "dash-dept": dashboard("dept", "/admin-dashboard"),
  "dash-tpo": dashboard("tpo", "/super-admin-dashboard"),
  badge: {
    role: "student", start: "/student-dashboard/skill-graph",
    note: "Java node → Verified badge and its evidence.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      await rec.click(p.getByRole("button", { name: /^Java/ }).first(), { settleMs: 600 });
      // Park the cursor on the panel heading so it never covers the "Verified" chip.
      await rec.cursorTo(p.getByText("What supports it", { exact: true }), 600);
      await rec.hold(5000);
    },
  },
  approve: {
    role: "dept", start: "/admin-dashboard/approvals",
    note: "AI recommendation → Approve.",
    async run(rec) {
      const p = rec.page;
      const card = p.locator("main").getByText("Shortlist 14 applicants for BluePeak technical interviews").locator("xpath=ancestor::*[.//button[normalize-space()='Approve']][1]");
      await rec.hold(800);
      await rec.cursorTo(card.getByText("AI recommendation").first(), 600);
      await rec.hold(1200);
      await rec.click(card.getByRole("button", { name: "Approve" }), { settleMs: 700 });
      await rec.hold(4000);
    },
  },
  landing: {
    role: "public", start: "/",
    note: "Landing page, signed out: hold on the hero, then a steady scroll a little faster than reading speed (~700 px/s).",
    async prepare(rec) { await park(rec); },
    async run(rec) {
      await rec.hold(700);
      await rec.page.evaluate(({ speed, ms }) => new Promise((resolve) => {
        // The landing page scrolls the window (use-landing-motion listens on window);
        // the product mock-up has its own inner scroll box, so don't search by point.
        // overlays.js forces `scroll-behavior: smooth !important`, so a plain scrollTop
        // write would restart a smooth scroll every frame; scroll with behavior "instant".
        const el = document.scrollingElement || document.documentElement;
        let y = el.scrollTop;
        const t0 = performance.now();
        let last = t0;
        const step = (t) => {
          const ramp = Math.min(1, (t - t0) / 500);          // ease into the scroll over 0.5 s
          y += (speed * ramp * (t - last)) / 1000;
          last = t;
          window.scrollTo({ top: y, behavior: "instant" });
          if (t - t0 < ms && el.scrollTop + el.clientHeight < el.scrollHeight - 2) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      }), { speed: 700, ms: 9000 });
      await rec.hold(300);
    },
  },
  institutions: {
    role: "tpo", start: "/super-admin-dashboard/institutions",
    note: "Institutions table: one tenant per college.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      for (const name of ["Sahyadri Institute of Technology", "Konkan College of Engineering", "Deccan Polytechnic"]) {
        await rec.cursorTo(p.getByText(name), 500);
        await rec.hold(700);
      }
      await rec.cursorTo(p.getByText("Cross-tenant isolation suite"), 600);
      await rec.hold(3500);
    },
  },
};
