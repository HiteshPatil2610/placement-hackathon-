/**
 * When a department needs the placement office's attention, as numbers
 * (dashboard-design "problem rules"). Used by the Institutional Overview and
 * Placement reports to flag a department on its own row, with the action
 * beside the flag, instead of a sentence elsewhere.
 *
 *  - Below average: its placement rate is RATE_GAP_POINTS or more under the
 *    institution's rate.
 *  - Low participation: under half its eligible pool has applied anywhere.
 *
 * A pool under MIN_POOL students is never flagged: on a tiny base one student
 * swings the rate by double digits, and a red flag would be noise.
 */

export const RATE_GAP_POINTS = 10;
export const LOW_PARTICIPATION_PERCENT = 50;
export const MIN_POOL = 5;

export interface DepartmentFigures {
  eligibleStudents: number;
  appliedStudents: number;
  placementRate: number;
}

export interface DepartmentFlag {
  /** One or two words for the chip. */
  label: string;
  /** The numbers behind it, for the tooltip. */
  tip: string;
}

export function departmentFlags(row: DepartmentFigures, institutionRate: number): DepartmentFlag[] {
  if (row.eligibleStudents < MIN_POOL) return [];
  const flags: DepartmentFlag[] = [];
  if (institutionRate - row.placementRate >= RATE_GAP_POINTS) {
    flags.push({
      label: "Below average",
      tip: `${row.placementRate}% placed against the institution's ${institutionRate}%`,
    });
  }
  const participation = Math.round((row.appliedStudents / row.eligibleStudents) * 100);
  if (participation < LOW_PARTICIPATION_PERCENT) {
    flags.push({
      label: "Low participation",
      tip: `${row.appliedStudents} of ${row.eligibleStudents} eligible students have applied (${participation}%)`,
    });
  }
  return flags;
}
