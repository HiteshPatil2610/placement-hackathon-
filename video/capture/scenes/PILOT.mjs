// Pilot (prompt 1): 10 s of the student dashboard, to prove capture → Premiere.
export const SHOTS = {
  dashboard: {
    role: "student",
    start: "/student-dashboard",
    async run(rec) {
      await rec.hold(2000);
      await rec.cursorTo({ x: 1100, y: 420 }, 550);
      await rec.hold(1500);
      await rec.scrollBy(380);
      await rec.hold(1800);
      await rec.cursorTo({ x: 760, y: 640 }, 500);
      await rec.hold(1200);
      await rec.scrollBy(-380);
      await rec.hold(1400);
    },
  },
};
