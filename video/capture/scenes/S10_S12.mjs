// S10–S12 Officer intelligence (sequence S10_S12_officer).
// tpo-switch: demo tour → Explore as TPO (1 s used).
// interventions (dept admin): Biggest cohort gaps → create "SQL workshop" → before/after (9 → 24).
// skill-demand (TPO): "containerisation (Docker/K8s)" → Docker 88% → Approve → Docker trend.
// forecast (TPO): department ranges → model card vs baseline.
// mentor (dept admin): Interventions → create a "Mentor group".
async function plan(rec, { name, kind, skill, size }) {
  const p = rec.page;
  const nameBox = p.getByLabel("Name");
  await rec.scrollTo(nameBox, { waitMs: 900 });
  await rec.type(nameBox, name, { delay: 55 });
  await rec.hold(300);
  await rec.click(p.getByLabel("Type"), { moveMs: 400, settleMs: 150 });
  await p.getByLabel("Type").selectOption({ label: kind });
  await rec.hold(400);
  await rec.click(p.getByLabel("Target skill"), { moveMs: 400, settleMs: 150 });
  await p.getByLabel("Target skill").selectOption({ label: skill });
  await rec.hold(400);
  const sizeBox = p.getByLabel("Cohort size");
  await rec.click(sizeBox, { moveMs: 350, settleMs: 100 });
  await sizeBox.fill(String(size));
  await rec.hold(400);
  await rec.click(p.getByRole("button", { name: /Create & assign/ }), { settleMs: 800 });
}

export const SHOTS = {
  "tpo-switch": {
    role: "dept", start: "/demo-tour",
    note: "Click Explore as TPO, land on the TPO dashboard.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(1200);
      await rec.click(p.getByRole("button", { name: "Explore as TPO" }), { moveMs: 450, settleMs: 200 });
      await p.waitForURL((u) => !u.pathname.startsWith("/demo-tour"), { timeout: 120000 });
      await rec.settle(1500);
      await rec.hold(2500);
    },
  },
  interventions: {
    role: "dept", start: "/admin-dashboard/interventions",
    note: "Gaps table → SQL workshop → before/after 9 → 24.",
    async run(rec) {
      const p = rec.page;
      const gaps = p.getByText("Biggest cohort gaps");
      await rec.scrollTo(gaps, { waitMs: 300 });
      await rec.hold(1500);
      await rec.cursorTo(p.getByRole("row", { name: /SQL\s+Quantra DA/ }), 700);
      await rec.hold(2500);
      await plan(rec, { name: "SQL workshop", kind: "Workshop", skill: "SQL", size: 40 });
      await rec.hold(1500);
      await rec.scrollTo(p.getByText("SQL for placements bootcamp"), { waitMs: 1000 });
      await rec.cursorTo(p.getByText("students with verified SQL").first(), 700);
      await rec.hold(5000);
    },
  },
  "skill-demand": {
    role: "tpo", start: "/super-admin-dashboard/skill-demand",
    note: "containerisation (Docker/K8s) → Docker 88% → Approve → Docker trend.",
    async run(rec) {
      const p = rec.page;
      const row = p.getByRole("row", { name: /containerisation/ });
      await rec.hold(1500);
      await rec.cursorTo(row.getByText(/containerisation/), 700);
      await rec.hold(1500);
      await rec.cursorTo(row.getByLabel("Taxonomy skill"), 600);
      await rec.hold(1200);
      await rec.cursorTo(row.getByText("88%"), 500);
      await rec.hold(1500);
      await rec.click(row.getByRole("button", { name: "Approve" }), { settleMs: 600 });
      await rec.hold(2000);
      await rec.scrollTo(p.getByText(/Demand over time/), { waitMs: 1000 });
      await rec.cursorTo(p.locator("main").getByText("Docker", { exact: true }).last(), 700);
      await rec.hold(5000);
    },
  },
  forecast: {
    role: "tpo", start: "/super-admin-dashboard/forecast",
    note: "Department ranges with uncertainty → model card vs baseline.",
    async run(rec) {
      const p = rec.page;
      await rec.scrollTo(p.getByText("Expected placements by end of season"), { waitMs: 300 });
      await rec.hold(1200);
      await rec.cursorTo(p.getByText(/82–94 of 112/), 700);
      await rec.hold(1500);
      await rec.cursorTo(p.getByText(/25–39 of 66/), 700);
      await rec.hold(2000);
      await rec.scrollTo(p.getByText("Brier score (lower is better)"), { waitMs: 1000 });
      await rec.cursorTo(p.getByText("Brier score (lower is better)"), 600);
      await rec.hold(4000);
    },
  },
  mentor: {
    role: "dept", start: "/admin-dashboard/interventions",
    note: "Create a Mentor group, then the new row at the top.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(800);
      await plan(rec, { name: "MECH mentor group", kind: "Mentor group", skill: "Spring Boot", size: 23 });
      await rec.hold(1200);
      await rec.scrollTo(p.getByText("MECH mentor group").first(), { waitMs: 1000 });
      await rec.cursorTo(p.getByText("MECH mentor group").first(), 600);
      await rec.hold(4000);
    },
  },
};
