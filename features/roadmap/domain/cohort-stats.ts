/**
 * Aggregate statistics for cohort reports (roadmap 3.5 interventions, 3.11
 * fairness monitoring).
 *
 * - A group smaller than the institution's minimum is suppressed: its rate is
 *   not shown, so a small cell cannot identify a student.
 * - Every rate carries a 95% Wilson interval, so a reader sees how uncertain
 *   a small group's number is.
 * - A selection-rate ratio below the review threshold (the four-fifths rule
 *   by default) *opens a human review*. It is a prompt to look, never proof of
 *   bias and never an automatic change to anyone's result.
 *
 * Pure.
 */

export interface GroupCount {
  group: string;
  selected: number;
  total: number;
}

export interface GroupRate {
  group: string;
  total: number;
  suppressed: boolean;
  /** 0–100, null when suppressed. */
  rate: number | null;
  low: number | null;
  high: number | null;
}

/** 95% Wilson score interval for k successes in n, as percentages. */
export function wilsonInterval(k: number, n: number, z = 1.96): { low: number; high: number } {
  if (n === 0) return { low: 0, high: 0 };
  const p = k / n;
  const denominator = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denominator;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denominator;
  const round = (value: number) => Math.round(value * 1000) / 10;
  return { low: round(Math.max(0, centre - margin)), high: round(Math.min(1, centre + margin)) };
}

export function groupRates(counts: GroupCount[], minimumCell: number): GroupRate[] {
  return counts.map(({ group, selected, total }) => {
    if (total < minimumCell) return { group, total, suppressed: true, rate: null, low: null, high: null };
    const { low, high } = wilsonInterval(selected, total);
    return { group, total, suppressed: false, rate: Math.round((selected / total) * 1000) / 10, low, high };
  });
}

export interface DisparityCheck {
  referenceGroup: string | null;
  flagged: { group: string; ratio: number }[];
}

/**
 * Each unsuppressed group's rate against the highest unsuppressed rate.
 * Groups whose ratio is below `threshold` are flagged for review.
 */
export function disparityCheck(rates: GroupRate[], threshold = 0.8): DisparityCheck {
  const shown = rates.filter((rate) => !rate.suppressed && rate.rate !== null);
  if (shown.length < 2) return { referenceGroup: null, flagged: [] };
  const reference = shown.reduce((best, rate) => (rate.rate! > best.rate! ? rate : best));
  if (!reference.rate) return { referenceGroup: reference.group, flagged: [] };
  return {
    referenceGroup: reference.group,
    flagged: shown
      .filter((rate) => rate.group !== reference.group)
      .map((rate) => ({ group: rate.group, ratio: Math.round((rate.rate! / reference.rate!) * 100) / 100 }))
      .filter((item) => item.ratio < threshold),
  };
}
