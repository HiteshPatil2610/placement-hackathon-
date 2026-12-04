// S03 · Reactive training: Drive Calendar scrolling into placement season,
// under GFX_S03_TooLate (chips sit at comp x≈1360, y 470/570). Full frame.
export const SHOTS = {
  calendar: {
    role: "dept",
    start: "/admin-dashboard/calendar",
    note: "Upcoming events list scrolling into placement season.",
    async run(rec) {
      await rec.hold(2500);
      await rec.scrollBy(260, { waitMs: 1600 });
      await rec.hold(1500);
      await rec.scrollBy(260, { waitMs: 1600 });
      await rec.hold(4500);
    },
  },
};
