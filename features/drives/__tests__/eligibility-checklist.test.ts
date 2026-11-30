import { describe, it, expect } from "vitest";
import {
  evaluateEligibility,
  type EligibilitySubject,
} from "../domain/eligibility-evaluator";
import type { EligibilityRuleInput } from "../domain/eligibility-rules";
import {
  buildEligibilityChecklist,
  criterionStatus,
} from "../domain/eligibility-checklist";

/**
 * The student's eligibility explanation (roadmap Part 1.1).
 *
 * The checklist is a reading of the evaluator's decision, never a second
 * judgement: its verdict must agree with `evaluation.eligible`, a criterion
 * the student has no value for reads MISSING (not a failing score), and a
 * standing block is the whole answer.
 */

const ist = (local: string) => new Date(new Date(`${local}Z`).getTime() - 330 * 60 * 1000);
const NOW = ist("2026-09-23T12:00:00"); // the 2027 batch is in semester 7
const FINAL = 2027;

const rule = (
  ruleType: EligibilityRuleInput["ruleType"],
  operator: EligibilityRuleInput["operator"],
  value: number | string[]
): EligibilityRuleInput => ({
  ruleType,
  operator,
  numberValue: typeof value === "number" ? value : null,
  listValue: typeof value === "number" ? [] : value,
});

const RULES = [
  rule("BATCH_YEAR", "IN", [String(FINAL)]),
  rule("CGPA", "GTE", 7),
  rule("ACTIVE_BACKLOGS", "LTE", 0),
];

function subject(over: Partial<EligibilitySubject> = {}): EligibilitySubject {
  return {
    approved: true,
    placed: false,
    optedIn: true,
    entryType: "REGULAR",
    expectedPassoutYear: FINAL,
    academic: {
      currentCGPA: 8.2,
      activeBacklogs: 0,
      pastBacklogCount: 0,
      tenthPercentage: 88,
      twelfthPercentage: 82,
      diplomaPercentage: null,
      currentSemester: 7,
    },
    semestersWithMarks: [1, 2, 3, 4, 5, 6],
    skills: [],
    ...over,
  };
}

const checklistFor = (over: Partial<EligibilitySubject> = {}, rules = RULES) => {
  const evaluation = evaluateEligibility(subject(over), rules, { now: NOW, window: "open" });
  return { evaluation, checklist: buildEligibilityChecklist(evaluation) };
};

describe("buildEligibilityChecklist", () => {
  it("is PROVISIONAL for an eligible student on a self-reported record", () => {
    const { evaluation, checklist } = checklistFor();
    expect(evaluation.eligible).toBe(true);
    expect(checklist.verdict).toBe("PROVISIONAL");
    expect(checklist.rows.every((row) => row.status === "MET" && row.reason === null)).toBe(true);
  });

  it("is ELIGIBLE when the department has attested the current academic version", () => {
    const { checklist } = checklistFor({
      academic: {
        ...subject().academic!,
        verificationStatus: "VERIFIED",
        dataSource: "ADMIN_ATTESTATION",
        version: 3,
        verifiedVersion: 3,
      },
    });
    expect(checklist.verdict).toBe("ELIGIBLE");
  });

  it("lists every failure with the student's own value and the evaluator's reason", () => {
    const { evaluation, checklist } = checklistFor({
      academic: { ...subject().academic!, currentCGPA: 6.5, activeBacklogs: 2 },
    });
    expect(checklist.verdict).toBe("NOT_ELIGIBLE");
    const failed = checklist.rows.filter((row) => row.status !== "MET");
    expect(failed.map((row) => row.actual)).toEqual(["6.5", "2"]);
    expect(failed.every((row) => row.status === "NOT_MET")).toBe(true);
    // Every failure the evaluator reported is on the checklist.
    expect(failed.map((row) => row.reason)).toEqual(evaluation.reasons);
  });

  it("reports a value the student has no record of as MISSING, not as a failing score", () => {
    const { checklist } = checklistFor(
      { entryType: "DIPLOMA", academic: { ...subject().academic!, twelfthPercentage: null, diplomaPercentage: 75 } },
      [...RULES, rule("TWELFTH_PERCENTAGE", "GTE", 60)]
    );
    const twelfth = checklist.rows.find((row) => row.key.startsWith("RULE:TWELFTH_PERCENTAGE"));
    expect(twelfth).toMatchObject({ status: "MISSING", actual: null });
    expect(twelfth!.reason).toMatch(/requires a 12th record/);
    expect(twelfth!.reason).not.toMatch(/You: 0/);
  });

  it("puts batch, then the final-year requirements, then the other rules — the evaluator's order", () => {
    const { checklist } = checklistFor();
    expect(checklist.rows.map((row) => row.key.split(":")[0] === "RULE" ? row.key.split(":")[1] : row.key)).toEqual([
      "BATCH_YEAR",
      "WRONG_SEMESTER",
      "MISSING_REQUIRED_MARKS",
      "CGPA",
      "ACTIVE_BACKLOGS",
    ]);
  });

  it("shows a missing semester mark as not met, naming the semester", () => {
    const { checklist } = checklistFor({ semestersWithMarks: [1, 2, 3, 4, 5] });
    const marks = checklist.rows.find((row) => row.key === "MISSING_REQUIRED_MARKS");
    expect(marks).toMatchObject({ status: "NOT_MET", actual: "Missing 6" });
  });

  it("shows a rejected academic record as its own row", () => {
    const { checklist } = checklistFor({
      academic: { ...subject().academic!, verificationStatus: "REJECTED" },
    });
    expect(checklist.verdict).toBe("NOT_ELIGIBLE");
    expect(checklist.rows[0]).toMatchObject({ key: "ACADEMIC_REJECTED", status: "NOT_MET" });
  });

  it("makes a standing block the whole answer — nothing else about the student is shown", () => {
    const { checklist } = checklistFor({
      optedIn: false,
      academic: { ...subject().academic!, currentCGPA: 4 },
    });
    expect(checklist).toMatchObject({ verdict: "NOT_ELIGIBLE", blockedBy: "OPTED_OUT" });
    expect(checklist.rows).toHaveLength(1);
    expect(checklist.rows[0].actual).toBeNull();
  });

  it("agrees with the evaluator's verdict on every case (one source of truth)", () => {
    const cases: Partial<EligibilitySubject>[] = [
      {},
      { placed: true },
      { approved: false },
      { expectedPassoutYear: 2028 },
      { expectedPassoutYear: null },
      { academic: null },
      { semestersWithMarks: [] },
      { academic: { ...subject().academic!, currentCGPA: null } },
    ];
    for (const over of cases) {
      const { evaluation, checklist } = checklistFor(over);
      expect(checklist.verdict === "NOT_ELIGIBLE").toBe(!evaluation.eligible);
      // Not eligible always shows at least one row that is not met.
      if (!evaluation.eligible) {
        expect(checklist.rows.some((row) => row.status !== "MET")).toBe(true);
      }
    }
  });
});

describe("criterionStatus", () => {
  it("reads passed / failed-with-value / failed-without-value", () => {
    expect(criterionStatus({ passed: true, actual: null })).toBe("MET");
    expect(criterionStatus({ passed: false, actual: "6.1" })).toBe("NOT_MET");
    expect(criterionStatus({ passed: false, actual: null })).toBe("MISSING");
  });
});
