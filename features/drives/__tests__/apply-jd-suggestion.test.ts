import { describe, expect, it } from "vitest";
import { applyJdSuggestion, planJdSuggestion, type JdApplyContext } from "../components/drive-form/apply-jd-suggestion";
import { EMPTY_DRIVE_FORM_VALUES } from "../components/drive-form/drive-form-values";
import type { JdSuggestion } from "../domain/jd-reader";

const SUPER: JdApplyContext = {
  role: "SUPER_ADMIN",
  departments: [
    { id: "d-comp", code: "COMP" },
    { id: "d-it", code: "IT" },
    { id: "d-mech", code: "MECH" },
  ],
  batchYears: [2026, 2027],
};
const DEPT: JdApplyContext = { role: "DEPARTMENT_ADMIN", departments: [{ id: "d-comp", code: "COMP" }], batchYears: [2027] };
const s = (suggestion: Omit<JdSuggestion, "source"> & { source?: string | null }) => ({ source: null, ...suggestion }) as JdSuggestion;

describe("applyJdSuggestion", () => {
  it("adds skills to what is there, without duplicates whatever the case", () => {
    const values = { ...EMPTY_DRIVE_FORM_VALUES, skills: "java, Git" };
    const next = applyJdSuggestion(values, s({ field: "skills", value: ["Java", "SQL", "git", "React"] }), SUPER);
    expect(next.values.skills).toBe("java, Git, SQL, React");
  });

  it("fills the eligibility numbers as the form's text", () => {
    let values = applyJdSuggestion(EMPTY_DRIVE_FORM_VALUES, s({ field: "minCGPA", value: 7.5 }), DEPT).values;
    values = applyJdSuggestion(values, s({ field: "maxActiveBacklogs", value: 0 }), DEPT).values;
    values = applyJdSuggestion(values, s({ field: "package", value: { lpa: 6, display: "6–8 LPA" } }), DEPT).values;
    expect(values).toMatchObject({ minCGPA: "7.5", maxActiveBacklogs: "0", packageOffered: "6", packageDisplay: "6–8 LPA" });
  });

  it("ticks only batches that have students here, and says which were left out", () => {
    const suggestion = s({ field: "batchYears", value: [2027, 2028] });
    expect(applyJdSuggestion(EMPTY_DRIVE_FORM_VALUES, suggestion, SUPER).values.batchYears).toEqual(["2027"]);
    expect(planJdSuggestion(suggestion, SUPER).reason).toMatch(/2028 has no students here yet/);
    expect(planJdSuggestion(s({ field: "batchYears", value: [2030] }), SUPER)).toMatchObject({ applicable: false });
  });

  it("Super Admin: picks the named departments, or all of them", () => {
    const named = applyJdSuggestion(
      EMPTY_DRIVE_FORM_VALUES,
      s({ field: "departments", value: { all: false, ids: ["d-comp", "d-it"], codes: ["COMP", "IT"] } }),
      SUPER
    ).values;
    expect(named).toMatchObject({ departmentMode: "SELECTED", departmentIds: ["d-comp", "d-it"] });
    const all = applyJdSuggestion(named, s({ field: "departments", value: { all: true } }), SUPER).values;
    expect(all).toMatchObject({ departmentMode: "ALL", departmentIds: [] });
  });

  it("department admin: branches are information only, never applied", () => {
    const suggestion = s({ field: "departments", value: { all: false, ids: ["d-comp", "d-it"], codes: ["COMP", "IT"] } });
    expect(planJdSuggestion(suggestion, DEPT)).toMatchObject({ applicable: false });
    expect(planJdSuggestion(suggestion, DEPT).reason).toMatch(/Also names IT/);
    expect(applyJdSuggestion(EMPTY_DRIVE_FORM_VALUES, suggestion, DEPT).values).toBe(EMPTY_DRIVE_FORM_VALUES);
    const notOurs = s({ field: "departments", value: { all: false, ids: ["d-it"], codes: ["IT"] } });
    expect(planJdSuggestion(notOurs, DEPT).reason).toMatch(/does not name your department \(COMP\)/);
  });

  it("rounds: selection rounds for a department, recruitment stages for the Super Admin", () => {
    const rounds = s({
      field: "rounds",
      value: [
        { name: "Aptitude Test", stageType: "APTITUDE" },
        { name: "HR Interview", stageType: "HR_INTERVIEW" },
      ],
    });
    expect(applyJdSuggestion(EMPTY_DRIVE_FORM_VALUES, rounds, DEPT).values.selectionRounds).toEqual(["Aptitude Test", "HR Interview"]);
    const stages = applyJdSuggestion(EMPTY_DRIVE_FORM_VALUES, rounds, SUPER).stages ?? [];
    expect(stages.map((stage) => stage.stageType)).toEqual(["APPLICATION", "APTITUDE", "HR_INTERVIEW", "OFFER"]);
  });

  it("appends requirement notes once each", () => {
    const values = { ...EMPTY_DRIVE_FORM_VALUES, requirements: "Strong DSA\nLocation: Pune" };
    const next = applyJdSuggestion(values, s({ field: "requirements", value: ["Location: Pune", "Bond of 18 months"] }), SUPER);
    expect(next.values.requirements).toBe("Strong DSA\nLocation: Pune\nBond of 18 months");
  });
});
