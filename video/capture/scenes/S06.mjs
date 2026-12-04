// S06 · Verified skill profile (script §5). Full-frame 1920×1080 shots.
export const SHOTS = {
  dashboard: {
    role: "student", start: "/student-dashboard", note: "Student dashboard, ~1 s used.",
    async run(rec) { await rec.hold(4000); },
  },
  "skill-graph": {
    role: "student", start: "/student-dashboard/skill-graph",
    note: "State legend Claimed → Verified, then the Java detail: verified by … recheck by.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(2500);
      for (const s of ["Claimed", "Observed", "Evidence linked", "Verified"]) {
        await rec.cursorTo(p.getByText(s, { exact: true }).first(), 550);
        await rec.hold(800);
      }
      await rec.hold(1500);
      await rec.cursorTo(p.getByText(/Verified by /).first(), 600);
      await rec.hold(2000);
      await rec.cursorTo(p.getByText(/Recheck by /).first(), 500);
      await rec.hold(7000);
    },
  },
  "connected-accounts": {
    role: "student", start: "/student-dashboard/connected-accounts",
    note: "Connect GitHub (read-only) → imported items shown as suggestions.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(2000);
      await rec.click(p.getByRole("button", { name: /Connect GitHub/ }), { settleMs: 1200 });
      await rec.hold(1500);
      await rec.click(p.getByRole("button", { name: /I agree, connect/ }), { settleMs: 1500 });
      const sync = p.getByRole("button", { name: /Sync|Import/ }).first();
      if (await sync.isVisible().catch(() => false)) await rec.click(sync, { settleMs: 1200 });
      await rec.hold(1200);
      await rec.scrollTo(p.getByText(/Imported evidence/).first());
      await rec.hold(6000);
    },
  },
  verification: {
    role: "dept", start: "/admin-dashboard/skill-verification",
    note: "Approve one claim (Verify) in the department queue.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(2000);
      const row = p.locator("tr", { hasText: "Rohan Joshi" }).first();
      await rec.cursorTo(row.getByText("React").first(), 550);
      await rec.hold(800);
      await rec.click(row.getByRole("button", { name: "Verify" }), { settleMs: 800 });
      await rec.hold(4500);
    },
  },
};
