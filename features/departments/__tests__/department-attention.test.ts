import { describe, expect, it } from "vitest";
import { departmentFlags } from "../domain/department-attention";

describe("departmentFlags", () => {
  it("flags a department 10 or more points below the institution's rate", () => {
    expect(departmentFlags({ eligibleStudents: 20, appliedStudents: 18, placementRate: 24 }, 34).map((flag) => flag.label)).toEqual([
      "Below average",
    ]);
    expect(departmentFlags({ eligibleStudents: 20, appliedStudents: 18, placementRate: 25 }, 34)).toEqual([]);
  });

  it("flags low participation under half the eligible pool", () => {
    const [flag] = departmentFlags({ eligibleStudents: 10, appliedStudents: 4, placementRate: 40 }, 34);
    expect(flag).toEqual({ label: "Low participation", tip: "4 of 10 eligible students have applied (40%)" });
    expect(departmentFlags({ eligibleStudents: 10, appliedStudents: 5, placementRate: 40 }, 34)).toEqual([]);
  });

  it("can raise both flags at once", () => {
    expect(departmentFlags({ eligibleStudents: 12, appliedStudents: 2, placementRate: 0 }, 30)).toHaveLength(2);
  });

  it("never flags a tiny pool, where one student swings the rate", () => {
    expect(departmentFlags({ eligibleStudents: 4, appliedStudents: 0, placementRate: 0 }, 50)).toEqual([]);
  });
});
