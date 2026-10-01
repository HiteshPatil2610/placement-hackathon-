import { describe, expect, it } from "vitest";
import {
  admissionHasBegun,
  assignedCount,
  checkTargetChange,
  orderQualifyingDrives,
  planAllocation,
  remainingToAllocate,
  restrictionForDrive,
  type BanState,
  type QualifyingDrive,
} from "../domain/ban-policy";

const day = (n: number) => new Date(Date.UTC(2026, 9, 1 + n));

const drive = (id: string, publishedDay: number | null, createdDay = 0): QualifyingDrive => ({
  masterDriveId: id,
  departmentDriveConfigId: `cfg-${id}`,
  departmentPublishedAt: publishedDay === null ? null : day(publishedDay),
  createdAt: day(createdDay),
});

const ban = (overrides: Partial<BanState> = {}): BanState => ({
  id: "ban-1",
  createdAt: day(0),
  effectiveTargetCount: 4,
  nextSequence: 1,
  allocationCompletedAt: null,
  waivedAt: null,
  opportunities: [],
  ...overrides,
});

/** Apply a plan to the ban states, as the reconciler writes it. */
function apply(bans: BanState[], qualifying: QualifyingDrive[]): BanState[] {
  const plan = planAllocation(bans, qualifying);
  return bans.map((state) => {
    const rows = plan.rows.filter((row) => row.banId === state.id);
    const update = plan.banUpdates.find((candidate) => candidate.banId === state.id);
    return {
      ...state,
      opportunities: [
        ...state.opportunities,
        ...rows.map((row) => ({ masterDriveId: row.masterDriveId, sequence: row.sequence })),
      ],
      nextSequence: update?.nextSequence ?? state.nextSequence,
      allocationCompletedAt:
        state.allocationCompletedAt ?? (update?.completed ? day(99) : null),
    };
  });
}

describe("ordering", () => {
  it("orders by department publication, then creation, then id — never input order", () => {
    const ordered = orderQualifyingDrives([
      drive("c", 3),
      drive("b", 1, 5),
      drive("a", 1, 5),
      drive("d", 1, 2),
      drive("e", null),
    ]);
    expect(ordered.map((d) => d.masterDriveId)).toEqual(["d", "a", "b", "c", "e"]);
  });
});

describe("N = 4 (the reference timeline)", () => {
  it("restricts opportunities 1–4 and admits the 5th", () => {
    const state = apply([ban()], [1, 2, 3, 4, 5].map((n) => drive(`d${n}`, n)));
    for (const n of [1, 2, 3, 4]) {
      expect(restrictionForDrive(state, `d${n}`)).toEqual({ banId: "ban-1", sequence: n, target: 4 });
    }
    expect(restrictionForDrive(state, "d5")).toBeNull();
    expect(assignedCount(state[0])).toBe(4);
    expect(remainingToAllocate(state[0])).toBe(0);
    expect(admissionHasBegun(state[0])).toBe(true);
  });

  it("keeps the first four restricted after the fifth appears later", () => {
    let state = apply([ban()], [1, 2, 3, 4].map((n) => drive(`d${n}`, n)));
    expect(state[0].allocationCompletedAt).not.toBeNull();
    state = apply(state, [1, 2, 3, 4, 5].map((n) => drive(`d${n}`, n)));
    for (const n of [1, 2, 3, 4]) expect(restrictionForDrive(state, `d${n}`)).not.toBeNull();
    expect(restrictionForDrive(state, "d5")).toBeNull();
  });

  it("appends later discoveries in discovery order without reordering earlier ones", () => {
    let state = apply([ban()], [drive("late-published", 9)]);
    state = apply(state, [drive("late-published", 9), drive("early-published", 1)]);
    expect(restrictionForDrive(state, "late-published")?.sequence).toBe(1);
    expect(restrictionForDrive(state, "early-published")?.sequence).toBe(2);
  });

  it("is idempotent: reconciling again plans nothing", () => {
    const qualifying = [1, 2, 3, 4, 5, 6].map((n) => drive(`d${n}`, n));
    const state = apply([ban()], qualifying);
    expect(planAllocation(state, qualifying)).toEqual({ rows: [], banUpdates: [] });
  });

  it("does not consume a second slot when a drive drops out and returns", () => {
    let state = apply([ban()], [drive("x", 1)]);
    state = apply(state, []); // eligibility lost
    state = apply(state, [drive("x", 1), drive("y", 2)]);
    expect(restrictionForDrive(state, "x")?.sequence).toBe(1);
    expect(restrictionForDrive(state, "y")?.sequence).toBe(2);
    expect(assignedCount(state[0])).toBe(2);
  });
});

describe("edge counts", () => {
  it("N = 0 restricts nothing", () => {
    const state = apply([ban({ effectiveTargetCount: 0 })], [drive("d1", 1), drive("d2", 2)]);
    expect(restrictionForDrive(state, "d1")).toBeNull();
    expect(restrictionForDrive(state, "d2")).toBeNull();
    expect(state[0].allocationCompletedAt).not.toBeNull();
  });

  it("N = 1 restricts exactly the first", () => {
    const state = apply([ban({ effectiveTargetCount: 1 })], [drive("d1", 1), drive("d2", 2)]);
    expect(restrictionForDrive(state, "d1")?.sequence).toBe(1);
    expect(restrictionForDrive(state, "d2")).toBeNull();
  });
});

describe("waivers and adjustments", () => {
  it("a waived ban restricts nothing and allocates nothing", () => {
    const state = apply([ban({ waivedAt: day(1) })], [drive("d1", 1)]);
    expect(state[0].opportunities).toHaveLength(0);
    expect(restrictionForDrive(state, "d1")).toBeNull();
  });

  it("a decrease releases the sequences above the new target", () => {
    const state = apply([ban()], [1, 2, 3].map((n) => drive(`d${n}`, n)));
    const decreased = [{ ...state[0], effectiveTargetCount: 2 }];
    expect(restrictionForDrive(decreased, "d2")).not.toBeNull();
    expect(restrictionForDrive(decreased, "d3")).toBeNull();
    expect(admissionHasBegun(decreased[0])).toBe(true);
  });

  it("refuses an increase once admission has begun, allows it before", () => {
    const partial = apply([ban()], [drive("d1", 1)])[0];
    expect(checkTargetChange(partial, 6)).toEqual({ ok: true });
    const full = apply([ban()], [1, 2, 3, 4, 5].map((n) => drive(`d${n}`, n)))[0];
    expect(checkTargetChange(full, 6)).toEqual({ ok: false, reason: "ADMISSION_BEGUN" });
    expect(checkTargetChange(full, 2)).toEqual({ ok: true });
  });

  it("rejects negative, fractional, excessive and unchanged targets", () => {
    const state = ban();
    expect(checkTargetChange(state, -1)).toEqual({ ok: false, reason: "OUT_OF_RANGE" });
    expect(checkTargetChange(state, 1.5)).toEqual({ ok: false, reason: "OUT_OF_RANGE" });
    expect(checkTargetChange(state, 101)).toEqual({ ok: false, reason: "OUT_OF_RANGE" });
    expect(checkTargetChange(state, 4)).toEqual({ ok: false, reason: "UNCHANGED" });
    expect(checkTargetChange({ ...state, waivedAt: day(1) }, 2)).toEqual({ ok: false, reason: "WAIVED" });
  });
});

describe("multiple episodes", () => {
  it("a drive blocked by an older ban stays blocked and does not use the newer ban's slot", () => {
    const older = { ...apply([ban({ effectiveTargetCount: 2 })], [drive("a", 1), drive("b", 2)])[0] };
    const newer = ban({ id: "ban-2", createdAt: day(5), effectiveTargetCount: 2 });
    const state = apply([older, newer], [drive("a", 1), drive("b", 2), drive("c", 3), drive("d", 4)]);
    expect(restrictionForDrive(state, "a")?.banId).toBe("ban-1");
    expect(restrictionForDrive(state, "b")?.banId).toBe("ban-1");
    expect(restrictionForDrive(state, "c")).toEqual({ banId: "ban-2", sequence: 1, target: 2 });
    expect(restrictionForDrive(state, "d")).toEqual({ banId: "ban-2", sequence: 2, target: 2 });
  });

  it("waiving the newer ban keeps the older ban's restrictions", () => {
    const older = apply([ban({ effectiveTargetCount: 1 })], [drive("a", 1)])[0];
    const newer = { ...ban({ id: "ban-2", createdAt: day(5), effectiveTargetCount: 1 }), waivedAt: day(6) };
    expect(restrictionForDrive([older, newer], "a")?.banId).toBe("ban-1");
  });
});
