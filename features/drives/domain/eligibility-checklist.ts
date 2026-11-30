import {
  STANDING_REASONS,
  type EligibilityEvaluation,
  type StandingBlock,
} from "./eligibility-evaluator";

/**
 * The student-facing explanation of one eligibility decision.
 *
 * Built only from what `evaluateEligibility` already decided — it never
 * re-judges a rule — so the checklist a student reads cannot disagree with
 * the drive list, `applyToDrive` or the notification fan-out (they all call
 * the same evaluator). Pure.
 *
 * What a student sees is their own values against the drive's criteria, and
 * nothing about anyone else.
 *
 * Each row is one of:
 *  - MET      the student's record satisfies it
 *  - NOT_MET  the student has a value and it falls short
 *  - MISSING  the student has no value on record for it — said as missing,
 *             never as a failing score (a diploma student has no 12th
 *             percentage; that is not "0%")
 *
 * The overall verdict adds PROVISIONAL: eligible on a self-reported academic
 * record that the department has not verified yet. The student may apply; the
 * verification happens later. It is not a failure.
 */

export type ChecklistStatus = "MET" | "NOT_MET" | "MISSING";

export type ChecklistVerdict = "ELIGIBLE" | "PROVISIONAL" | "NOT_ELIGIBLE";

export interface ChecklistRow {
  key: string;
  status: ChecklistStatus;
  /** What the criterion asks for — "CGPA ≥ 7.5". */
  description: string;
  /** The student's own value, or null when they have none on record. */
  actual: string | null;
  /** What to do about it, for the student. Null when met. */
  reason: string | null;
}

export interface EligibilityChecklist {
  verdict: ChecklistVerdict;
  /** Set when a standing check stopped the evaluation; `rows` is then that one check. */
  blockedBy: StandingBlock | null;
  rows: ChecklistRow[];
}

/** Labels for the standing checks, shown as the checklist's only row when one fails. */
export const STANDING_LABELS: Record<StandingBlock, string> = {
  NOT_APPROVED: "Registration approved",
  PLACED: "Not already placed",
  OPTED_OUT: "Opted in to campus placement",
  DEPARTMENT: "Your department is eligible",
};

/**
 * One criterion's status from what was recorded about it. Shared with the
 * admin's snapshot view, which reads `{ passed, actual }` back from a stored
 * application, so both describe a missing value the same way.
 */
export function criterionStatus(criterion: { passed: boolean; actual: string | null }): ChecklistStatus {
  if (criterion.passed) return "MET";
  return criterion.actual === null ? "MISSING" : "NOT_MET";
}

export function buildEligibilityChecklist(
  evaluation: EligibilityEvaluation
): EligibilityChecklist {
  if (evaluation.blockedBy) {
    return {
      verdict: "NOT_ELIGIBLE",
      blockedBy: evaluation.blockedBy,
      rows: [
        {
          key: `STANDING:${evaluation.blockedBy}`,
          status: "NOT_MET",
          description: STANDING_LABELS[evaluation.blockedBy],
          actual: null,
          // The evaluator's reason (it carries the package-policy wording for
          // a placed student), else the standard one.
          reason: evaluation.reasons[0] ?? STANDING_REASONS[evaluation.blockedBy],
        },
      ],
    };
  }

  const toRow = (
    key: string,
    criterion: { passed: boolean; description: string; actual: string | null; reason: string | null }
  ): ChecklistRow => ({
    key,
    status: criterionStatus(criterion),
    description: criterion.description,
    actual: criterion.actual,
    reason: criterion.passed ? null : criterion.reason,
  });

  // The evaluator's own order: batch, the final-year requirements, then every
  // other rule of the drive.
  const ruleRows = evaluation.results.map((result, index) =>
    toRow(`RULE:${result.rule.ruleType}:${result.rule.operator}:${index}`, result)
  );
  const batchRows = ruleRows.filter((row) => row.key.startsWith("RULE:BATCH_YEAR:"));
  const otherRows = ruleRows.filter((row) => !row.key.startsWith("RULE:BATCH_YEAR:"));

  const rows: ChecklistRow[] = [];
  if (evaluation.codes.includes("ACADEMIC_REJECTED")) {
    rows.push({
      key: "ACADEMIC_REJECTED",
      status: "NOT_MET",
      description: "Academic record accepted by your department",
      actual: "Rejected",
      reason: "Your academic record was rejected. Update it before applying.",
    });
  }
  rows.push(
    ...batchRows,
    ...evaluation.requirements.map((requirement) => toRow(requirement.code, requirement)),
    ...otherRows
  );

  return {
    verdict: !evaluation.eligible
      ? "NOT_ELIGIBLE"
      : evaluation.assurance === "CONFIRMED"
        ? "ELIGIBLE"
        : "PROVISIONAL",
    blockedBy: null,
    rows,
  };
}

/** Plain-language headline for each verdict, shared by the student and admin views. */
export const VERDICT_LABELS: Record<ChecklistVerdict, string> = {
  ELIGIBLE: "Eligible",
  PROVISIONAL: "Provisionally eligible",
  NOT_ELIGIBLE: "Not eligible",
};

export const PROVISIONAL_EXPLANATION =
  "Your academic details are self-reported and have not been verified by your department yet. You can apply; your department will verify them.";
