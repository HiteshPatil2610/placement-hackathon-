// S05 · Three innovations (video/campushire-video-script.md §5).
// Three inset clips play inside GFX_S05_Cards' 480×270 frames, so they are
// recorded at 1280×720 CSS px with device scale 1.5 (1920×1080 frames, larger
// UI) and run ~26 s: each sits in its frame from the cards' first appearance
// to the fade on "Let me show you". The demo-tour shot is full frame.
const INSET = { viewport: { width: 1280, height: 720 }, dpr: 1.5 };

export const SHOTS = {
  "skill-evidence": {
    role: "student",
    start: "/student-dashboard/skill-evidence",
    note: "Claimed → Observed → Evidence linked → Verified, then the Verified skill cards.",
    ...INSET,
    async prepare(rec) {
      await rec.scrollTo(rec.page.getByText(/^Claimed · \d/), { waitMs: 600 });
    },
    async run(rec) {
      const p = rec.page;
      await rec.hold(3500);
      for (const label of [/^Claimed · \d/, /^Observed · \d/, /^Evidence linked · \d/, /^Verified · \d/]) {
        await rec.cursorTo(p.getByText(label).first(), 550);
        await rec.hold(900);
      }
      await rec.cursorTo(p.getByText("Verified", { exact: true }).first(), 600);
      await rec.hold(2500);
      await rec.cursorTo(p.getByText(/Verified by /).first(), 600);
      await rec.hold(14000);
    },
  },
  "skill-demand": {
    role: "tpo",
    start: "/super-admin-dashboard/skill-demand",
    note: "JD phrase “containerisation (Docker/K8s)” mapped to Docker, then Approve.",
    ...INSET,
    async prepare(rec) {
      await rec.scrollTo(rec.page.locator("tr", { hasText: "containerisation" }), { waitMs: 600 });
    },
    async run(rec) {
      const row = rec.page.locator("tr", { hasText: "containerisation" }).first();
      await rec.hold(3000);
      await rec.cursorTo(row.getByText("containerisation"), 600);
      await rec.hold(1200);
      const select = row.locator("select").first();
      await rec.cursorTo(select, 550);
      await rec.hold(300);
      await select.selectOption({ label: "Docker" });
      await rec.hold(1500);
      await rec.click(row.getByRole("button", { name: "Approve" }));
      await rec.hold(16000);
    },
  },
  "drive-reason": {
    role: "student",
    start: "/student-dashboard",
    note: "A drive's eligibility checklist with the reason in the app's own wording.",
    ...INSET,
    async prepare(rec) {
      const href = await rec.page.locator('a[href*="/student-dashboard/drives/"]').first().getAttribute("href");
      await rec.goto(href, { settleMs: 2000 });
      await rec.scrollTo(rec.page.getByText(/eligib/i).first(), { waitMs: 600 });
    },
    async run(rec) {
      await rec.hold(3000);
      await rec.cursorTo(rec.page.getByText(/eligib/i).first(), 600);
      await rec.hold(2000);
      await rec.scrollBy(160);
      await rec.hold(18000);
    },
  },
  "demo-tour": {
    role: "student",
    start: "/demo-tour",
    note: "Cursor clicks “Explore as student” on “Let me show you”.",
    async run(rec) {
      await rec.hold(1500);
      await rec.click(rec.page.getByRole("button", { name: "Explore as student" }), { settleMs: 400 });
      await rec.page.waitForURL((u) => !u.pathname.startsWith("/demo-tour"), { timeout: 60000 });
      await rec.settle(1500);
      await rec.hold(2000);
    },
  },
};
