/**
 * Skill evidence lifecycle (roadmap 2.1).
 *
 * A student's skill claim moves Claimed -> Observed -> Evidence-linked ->
 * Verified -> Expired. The state is *derived* from the evidence and the
 * verification record, never stored, so it cannot drift: a "Verified" label
 * always rests on active evidence plus an unrevoked, unexpired verification,
 * and removing or revoking the evidence takes the label away by itself.
 *
 * Pure. In the preview it runs on sample data; the real build feeds it rows.
 */

export type SkillState = "CLAIMED" | "OBSERVED" | "EVIDENCE_LINKED" | "VERIFIED" | "EXPIRED";

export type EvidenceKind = "CERTIFICATE" | "PROJECT" | "ASSESSMENT" | "MENTOR" | "INTERNSHIP" | "GITHUB";

export interface SkillEvidence {
  id: string;
  kind: EvidenceKind;
  title: string;
  addedAt: Date;
  /** REVOKED: withdrawn by a reviewer; DELETED: removed by the student. */
  status: "ACTIVE" | "REVOKED" | "DELETED";
}

export interface SkillVerification {
  verifiedAt: Date;
  expiresAt: Date | null;
  verifier: string;
  method: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  rationale: string;
  revokedAt: Date | null;
}

export interface SkillAssertion {
  skillName: string;
  /** Seen in the student's own work (a project, an assessment) without linked proof. */
  observed: boolean;
  evidence: SkillEvidence[];
  verification: SkillVerification | null;
}

export const SKILL_STATE_LABELS: Record<SkillState, string> = {
  CLAIMED: "Claimed",
  OBSERVED: "Observed",
  EVIDENCE_LINKED: "Evidence linked",
  VERIFIED: "Verified",
  EXPIRED: "Expired",
};

export const EVIDENCE_KIND_LABELS: Record<EvidenceKind, string> = {
  CERTIFICATE: "Certificate",
  PROJECT: "Project",
  ASSESSMENT: "Assessment result",
  MENTOR: "Mentor attestation",
  INTERNSHIP: "Internship",
  GITHUB: "GitHub repository",
};

export const SKILL_STATE_ORDER: SkillState[] = ["CLAIMED", "OBSERVED", "EVIDENCE_LINKED", "VERIFIED", "EXPIRED"];

export function activeEvidence(assertion: Pick<SkillAssertion, "evidence">): SkillEvidence[] {
  return assertion.evidence.filter((item) => item.status === "ACTIVE");
}

export function skillState(assertion: SkillAssertion, now: Date = new Date()): SkillState {
  const evidence = activeEvidence(assertion);
  const verification = assertion.verification;

  if (verification && !verification.revokedAt && evidence.length > 0) {
    if (verification.expiresAt && verification.expiresAt.getTime() <= now.getTime()) return "EXPIRED";
    return "VERIFIED";
  }
  if (evidence.length > 0) return "EVIDENCE_LINKED";
  return assertion.observed ? "OBSERVED" : "CLAIMED";
}

/** Days until a verification lapses, or null when it does not expire (or is not verified). */
export function daysUntilExpiry(assertion: SkillAssertion, now: Date = new Date()): number | null {
  if (skillState(assertion, now) !== "VERIFIED") return null;
  const expiresAt = assertion.verification?.expiresAt;
  if (!expiresAt) return null;
  return Math.ceil((expiresAt.getTime() - now.getTime()) / 86_400_000);
}
