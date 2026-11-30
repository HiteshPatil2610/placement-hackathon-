/**
 * Human review of a proposed action (roadmap 2.3 appeals, 2.7 approvals).
 *
 *   PROPOSED --approve--> APPROVED --execute--> EXECUTED
 *   PROPOSED --reject---> REJECTED
 *   PROPOSED --return---> RETURNED --resubmit--> PROPOSED
 *
 * Proposal, decision and execution are separate steps. A candidate-affecting
 * action can be executed only after a permitted human approved it, and never
 * by the account that proposed it. A rejection or a return needs a reason.
 *
 * Pure: the real build calls this inside the server action, not only the UI.
 */

export type ReviewState = "PROPOSED" | "APPROVED" | "REJECTED" | "RETURNED" | "EXECUTED";
export type ReviewAction = "approve" | "reject" | "return" | "resubmit" | "execute";

export interface ReviewItem {
  state: ReviewState;
  proposedBy: string;
  decidedBy: string | null;
}

const TRANSITIONS: Record<ReviewState, Partial<Record<ReviewAction, ReviewState>>> = {
  PROPOSED: { approve: "APPROVED", reject: "REJECTED", return: "RETURNED" },
  RETURNED: { resubmit: "PROPOSED" },
  APPROVED: { execute: "EXECUTED" },
  REJECTED: {},
  EXECUTED: {},
};

export type ReviewDecision = { ok: true; next: ReviewState } | { ok: false; error: string };

export function decideReview(
  item: ReviewItem,
  action: ReviewAction,
  actor: { id: string; mayReview: boolean },
  reason?: string
): ReviewDecision {
  const next = TRANSITIONS[item.state][action];
  if (!next) return { ok: false, error: `Cannot ${action} an item that is ${REVIEW_STATE_LABELS[item.state].toLowerCase()}.` };

  if (action === "approve" || action === "reject" || action === "return") {
    if (!actor.mayReview) return { ok: false, error: "You are not a permitted reviewer for this item." };
    if (actor.id === item.proposedBy) return { ok: false, error: "The proposer cannot review their own proposal." };
    if (action !== "approve" && !reason?.trim()) return { ok: false, error: "Give a reason so the requester knows why." };
  }
  if (action === "execute" && !item.decidedBy) {
    return { ok: false, error: "An approved item must name the human who approved it." };
  }
  return { ok: true, next };
}

export const REVIEW_STATE_LABELS: Record<ReviewState, string> = {
  PROPOSED: "Awaiting review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  RETURNED: "Returned for changes",
  EXECUTED: "Done",
};
