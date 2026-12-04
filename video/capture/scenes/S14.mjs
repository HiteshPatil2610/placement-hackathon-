// S14 Drives end to end (sequence S14_drives_montage). Run on freshly reset demo data
// (npm run demo:reset, then npm run demo). Drive ids are looked up by company name.
const JD = `Vertex Robotics — Embedded Systems Engineer (Campus 2027)
Package: 9 LPA. Eligibility: B.E. EXTC, MECH or COMP, batch 2023-27, minimum CGPA 7.5, no active backlogs.
Skills: Embedded C, C++, Verilog, Git.
Selection process: Aptitude test, technical interview, HR interview.`;

async function deptDriveHref(rec, company) {
  await rec.goto("/admin-dashboard/drives", { settleMs: 800 });
  const row = rec.page.locator("main tr", { hasText: company }).first();
  const href = await row.locator("a[href*='/admin-dashboard/drives/']").first().getAttribute("href");
  return href.split("?")[0];
}

export const SHOTS = {
  "post-drive": {
    role: "tpo", start: "/super-admin-dashboard/drives/new",
    note: "Open JD reader → paste JD → Read → suggestions → assign departments.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      await rec.click(p.getByRole("button", { name: "Open", exact: true }), { settleMs: 500 });
      const box = p.locator("#jd-assistant-text");
      await rec.click(box, { settleMs: 200 });
      await box.fill(JD);
      await rec.hold(1200);
      await rec.click(p.getByRole("button", { name: /Read job description/ }), { settleMs: 1500 });
      await p.getByRole("button", { name: /^Use / }).first().waitFor({ timeout: 30000 });
      await rec.settle(600);
      await rec.cursorTo(p.getByRole("button", { name: /^Use / }).first(), 600);
      await rec.hold(2500);
      const spec = p.getByText("Specific departments", { exact: true });
      await rec.scrollTo(spec, { waitMs: 900 });
      await rec.click(spec, { settleMs: 500 });
      for (const d of ["COMP", "EXTC", "MECH"]) {
        const cb = p.getByRole("checkbox", { name: new RegExp(d) }).first();
        if (await cb.count()) await rec.click(cb, { moveMs: 350, settleMs: 250 });
      }
      await rec.hold(2500);
    },
  },
  central: {
    role: "tpo", start: "/super-admin-dashboard/drives",
    note: "Central Drives list with assigned departments and next stage dates.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      await rec.cursorTo(p.locator("main").getByText(/Next stage/).first(), 700);
      await rec.hold(1000);
      await rec.cursorTo(p.locator("main").getByText("MECH", { exact: true }).nth(1), 600);
      await rec.hold(3000);
    },
  },
  eligibility: {
    role: "dept", start: "/admin-dashboard/drives",
    async prepare(rec) { rec.href = await deptDriveHref(rec, "Vertex Robotics"); await rec.goto(rec.href + "?tab=eligibility", { settleMs: 1500 }); },
    note: "Vertex workspace → Eligibility tab.",
    async run(rec) {
      await rec.hold(800);
      await rec.cursorTo(rec.page.locator("main").getByText(/CGPA/).first(), 700);
      await rec.hold(3500);
    },
  },
  applications: {
    role: "dept", start: "/admin-dashboard/drives",
    async prepare(rec) { rec.href = await deptDriveHref(rec, "Vertex Robotics"); await rec.goto(rec.href + "?tab=applications", { settleMs: 1500 }); },
    note: "Applications → Promote students → select everyone.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      await rec.click(p.getByRole("button", { name: /Promote students/ }), { settleMs: 1200 });
      await p.getByLabel("Promotion round").waitFor({ timeout: 20000 });
      await rec.settle(500);
      const all = p.getByLabel("Select everyone shown");
      if (await all.count()) await rec.click(all, { settleMs: 400 });
      await rec.hold(3000);
    },
  },
  placement: {
    role: "dept", start: "/admin-dashboard/drives",
    async prepare(rec) { rec.href = await deptDriveHref(rec, "Kestrel Logistics"); await rec.goto(rec.href + "?tab=placement", { settleMs: 1500 }); },
    note: "Kestrel workspace → Placement tab.",
    async run(rec) {
      await rec.hold(800);
      await rec.cursorTo(rec.page.locator("main table tr").nth(1), 700);
      await rec.hold(3000);
    },
  },
  placements: {
    role: "tpo", start: "/super-admin-dashboard/placements",
    note: "TPO Placements page.",
    async run(rec) {
      await rec.hold(800);
      await rec.cursorTo(rec.page.locator("main table tr").nth(2), 700);
      await rec.hold(3000);
    },
  },
  reports: {
    role: "tpo", start: "/super-admin-dashboard/reports",
    note: "Reports dashboard.",
    async run(rec) {
      await rec.hold(800);
      await rec.cursorTo(rec.page.locator("main").getByText("Placement rate", { exact: true }).first(), 700);
      await rec.hold(1200);
      await rec.scrollBy(380, { waitMs: 900 });
      await rec.hold(2500);
    },
  },
  "student-card": {
    // BluePeak's department drive id (same id on the student route). Ids change on
    // every demo:reset: set S14_BLUEPEAK_ID or update this default (admin drives list).
    role: "student", start: `/student-dashboard/drives/${process.env.S14_BLUEPEAK_ID || "cmx7a3qzc00w2u5tgb2nisfe0"}`,
    note: "BluePeak drive → Eligibility Checklist, held.",
    async run(rec) {
      const p = rec.page;
      // Centre the last reasons so the whole checklist sits above the end caption.
      await rec.scrollTo(p.getByText(/Department: Computer Engineering/), { waitMs: 300 });
      await rec.hold(800);
      await rec.cursorTo(p.getByText(/CGPA ≥ 8 · You: 8.7/), 700);
      await rec.hold(1200);
      await rec.cursorTo(p.getByText(/Department: Computer Engineering/), 700);
      await rec.hold(5000);
    },
  },
};
