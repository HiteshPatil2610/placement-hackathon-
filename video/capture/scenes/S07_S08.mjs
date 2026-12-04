// S07 Target roles + S08 Learning path (script §5), one sequence S07_S08_learning_path.
const ROLES = ["BluePeak Fintech — Full Stack Developer", "Quantra Analytics — Data Analyst"];

export const SHOTS = {
  roles: {
    role: "student", start: "/student-dashboard/learning-path",
    note: "Target role Nimbus → BluePeak → Quantra (% met changes), then the met/unmet list.",
    async run(rec) {
      const p = rec.page;
      const select = p.locator("select").first();
      await rec.hold(2500);
      await rec.cursorTo(p.getByText(/of requirements met/).first(), 550);
      await rec.hold(1200);
      for (const label of ROLES) {
        await rec.cursorTo(select, 550);
        await rec.hold(300);
        await select.selectOption({ label });
        await rec.hold(500);
        await rec.cursorTo(p.getByText(/of requirements met/).first(), 500);
        await rec.hold(1600);
      }
      await rec.scrollTo(p.getByText("Requirement by requirement").first());
      await rec.hold(800);
      for (const t of ["Met (verified)", "Needs evidence", "Missing"]) {
        await rec.cursorTo(p.getByText(t, { exact: true }).first(), 550);
        await rec.hold(900);
      }
      await rec.hold(6000);
    },
  },
  steps: {
    role: "student", start: "/student-dashboard/learning-path",
    note: "Learning path steps (BluePeak role). No role has a SQL step for this student (SQL is verified), so the step highlighted is “Node.js — Write an Express API backed by PostgreSQL” and its evidence tag.",
    async prepare(rec) {
      const p = rec.page;
      await p.locator("select").first().selectOption({ label: "BluePeak Fintech — Full Stack Developer" });
      await rec.hold(600);
      await rec.scrollTo(p.getByText("Your learning path").first(), { waitMs: 800 });
    },
    async run(rec) {
      const p = rec.page;
      await rec.hold(3000);
      for (const t of ["Ship a 3-page React app", "Write an Express API backed by PostgreSQL", "Convert an existing JS project"]) {
        await rec.cursorTo(p.getByText(t).first(), 550);
        await rec.hold(800);
      }
      await rec.cursorTo(p.getByText("Write an Express API backed by PostgreSQL").first(), 550);
      await rec.hold(1500);
      await rec.cursorTo(p.getByText(/Evidence: GitHub repository · ~12 h/).first(), 550);
      await rec.hold(9000);
    },
  },
};
