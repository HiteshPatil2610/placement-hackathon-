/**
 * The words a student is shown about an offer-rejection restriction. Pure, so
 * the notification, the dashboard and the tests all say the same thing, and
 * nothing ever tells a restricted student they can apply to a blocked drive.
 */

const drives = (n: number) => `${n} eligible placement drive${n === 1 ? "" : "s"}`;

export type RestrictionNoticeInput =
  | {
      kind: "ISSUED";
      companyName: string;
      roleName: string;
      count: number;
      reason: string;
      issuerName: string;
    }
  | { kind: "ADJUSTED"; previous: number; next: number; reason: string }
  | { kind: "WAIVED"; reason: string };

export function restrictionNotice(input: RestrictionNoticeInput): { title: string; message: string } {
  switch (input.kind) {
    case "ISSUED":
      if (input.count === 0) {
        return {
          title: `Offer declined — ${input.companyName}`,
          message: `${input.issuerName} recorded that you declined the offer from ${input.companyName} (${input.roleName}), and the placement was withdrawn. No application restriction applies. Reason: ${input.reason}`,
        };
      }
      return {
        title: `Application restriction — ${input.companyName}`,
        message: `${input.issuerName} recorded that you declined the offer from ${input.companyName} (${input.roleName}), and the placement was withdrawn. Under the institution's policy, set by the Super Admin, you cannot apply to the next ${drives(input.count)}. You will still see those drives and receive their notifications; later eligible drives are open to you as usual. Reason: ${input.reason}`,
      };
    case "ADJUSTED":
      return {
        title: "Application restriction changed",
        message: `The Super Admin changed your offer-rejection restriction from ${drives(input.previous)} to ${drives(input.next)}. Drives you were already allowed to apply to stay open to you. Reason: ${input.reason}`,
      };
    case "WAIVED":
      return {
        title: "Application restriction lifted",
        message: `The Super Admin lifted your offer-rejection restriction. You can apply to eligible drives under the usual rules. Reason: ${input.reason}`,
      };
  }
}

/** The dashboard line for one ban (plan §7). */
export function restrictionSummaryLine(summary: {
  target: number;
  assigned: number;
  remaining: number;
}): string {
  if (summary.target === 0) return "No application restriction applies.";
  if (summary.remaining > 0) {
    return `Your restriction covers ${drives(summary.target)}. ${summary.assigned} ${
      summary.assigned === 1 ? "has" : "have"
    } been assigned; ${summary.remaining} more will be restricted as new eligible drives open.`;
  }
  return `The ${summary.target} assigned drive${summary.target === 1 ? "" : "s"} remain${
    summary.target === 1 ? "s" : ""
  } restricted. Later eligible drives are available.`;
}

/** The badge on a restricted drive card: "Opportunity 2 of 4". */
export function restrictionBadge(restriction: { sequence: number; target: number }): string {
  return `Application restricted (opportunity ${restriction.sequence} of ${restriction.target})`;
}
