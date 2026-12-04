// S13 Agents & fairness (sequence S13_fairness).
// fairness (TPO): rates with sample sizes → Entry type → gap flagged → open a review.
// approvals (dept admin): AI recommendation awaiting review → Approve → its audit trail.
// audit (TPO): Audit Log rows, cursor down the rows, open Details.
export const SHOTS = {
  fairness: {
    role: "tpo", start: "/super-admin-dashboard/fairness",
    note: "Gender rates → Entry type → review flag → Open review.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(1200);
      await rec.cursorTo(p.getByRole("row", { name: /Women/ }).getByText("140"), 700);
      await rec.hold(1200);
      await rec.cursorTo(p.getByText(/Suppressed \(n < 10\)/), 600);
      await rec.hold(1000);
      await rec.click(p.getByLabel("Group"), { moveMs: 500, settleMs: 150 });
      await p.getByLabel("Group").selectOption({ label: "Entry type (regular / lateral)" });
      await rec.hold(1500);
      await rec.cursorTo(p.getByRole("row", { name: /Lateral/ }), 600);
      await rec.hold(1500);
      const note = p.getByLabel("Review note");
      await rec.scrollTo(note, { waitMs: 600 });
      await rec.type(note, "Check lateral-entry shortlisting", { delay: 45 });
      await rec.hold(300);
      await rec.click(p.getByRole("button", { name: "Open review" }), { settleMs: 600 });
      await rec.cursorTo(p.getByText(/Review case open/), 500);
      await rec.hold(4000);
    },
  },
  approvals: {
    role: "dept", start: "/admin-dashboard/approvals",
    note: "AI recommendation → Approve → audit trail.",
    async run(rec) {
      const p = rec.page;
      const card = p.locator("main").getByText("Shortlist 14 applicants for BluePeak technical interviews").locator("xpath=ancestor::*[.//button[normalize-space()='Approve']][1]");
      await rec.hold(1000);
      await rec.cursorTo(card.getByText("AI recommendation").first(), 700);
      await rec.hold(1300);
      await rec.cursorTo(card.getByText(/Evidence:/).first(), 600);
      await rec.hold(1300);
      await rec.click(card.getByRole("button", { name: "Approve" }), { settleMs: 700 });
      await rec.hold(1500);
      await rec.click(card.getByText("Audit trail").first(), { settleMs: 700 });
      await rec.hold(4500);
    },
  },
  audit: {
    role: "tpo", start: "/audit-logs",
    note: "Audit Log rows → Details.",
    async run(rec) {
      const p = rec.page;
      await rec.hold(1000);
      const rows = p.locator("tbody tr");
      await rec.cursorTo(rows.nth(0), 700);
      await rec.hold(900);
      await rec.cursorTo(rows.nth(1), 500);
      await rec.hold(900);
      await rec.click(p.getByText("Details").first(), { settleMs: 700 });
      await rec.hold(4000);
    },
  },
};
