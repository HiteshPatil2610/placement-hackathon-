// S09 · Mock drive (script §5): start, timer, two answers, Submit, report by
// round and topic, a weak topic's explanation, the learning-path link.
export const SHOTS = {
  "mock-drive": {
    role: "student", start: "/student-dashboard/self-assessment",
    note: "Start → timer → two answers → Submit → report → weak topic explanation → learning path link.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(2000);
      await rec.click(p.getByRole("button", { name: "Start mock drive" }), { settleMs: 600 });
      await rec.hold(1800);
      const radios = p.locator('input[type="radio"]');
      const names = await radios.evaluateAll((els) => [...new Set(els.map((e) => e.name))]);
      for (const n of names.slice(0, 2)) {
        await rec.click(p.locator(`input[type="radio"][name="${n}"]`).nth(1), { moveMs: 450, settleMs: 200 });
        await rec.hold(700);
      }
      const submit = p.getByRole("button", { name: "Submit" });
      await rec.scrollTo(submit, { waitMs: 900 });
      await rec.click(submit, { settleMs: 900 });
      await rec.scrollTo(p.locator("main").getByText(/by round/i).first(), { waitMs: 900 }).catch(() => {});
      await rec.hold(2500);
      const link = p.getByRole("link", { name: "learning path" }).first();
      await rec.scrollTo(link, { waitMs: 900 });
      await rec.cursorTo(link, 600);
      await rec.hold(1500);
      await rec.hold(8000);
    },
  },
};
