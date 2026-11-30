/**
 * Purpose-specific consent (roadmap 2.2).
 *
 * Consent is an append-only history of events per purpose, never a mutable
 * Boolean. The effective grant for a purpose is its latest event; a grant
 * given under an older notice version is still effective but flagged for
 * re-consent. Integrations ask `isGranted` and nothing else, so a withdrawal
 * stops collection the moment it is recorded.
 *
 * Pure.
 */

export interface ConsentPurpose {
  id: string;
  label: string;
  description: string;
  /** The notice version currently shown to students for this purpose. */
  noticeVersion: string;
  /** Required for the core placement service; cannot be withdrawn here. */
  required?: boolean;
}

export interface ConsentEvent {
  purposeId: string;
  action: "GRANTED" | "WITHDRAWN";
  at: Date;
  noticeVersion: string;
  /** Who recorded it: the student, or an administrator on their behalf. */
  by: string;
}

export interface EffectiveConsent {
  purpose: ConsentPurpose;
  status: "GRANTED" | "WITHDRAWN" | "NEVER_ASKED";
  since: Date | null;
  /** The notice version the latest event was recorded under; null if never asked. */
  noticeVersion: string | null;
  /** Granted under an older notice; the student should review the new one. */
  needsReconsent: boolean;
}

export function effectiveConsents(purposes: ConsentPurpose[], events: ConsentEvent[]): EffectiveConsent[] {
  return purposes.map((purpose) => {
    const latest = events
      .filter((event) => event.purposeId === purpose.id)
      .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
    if (!latest) return { purpose, status: "NEVER_ASKED", since: null, noticeVersion: null, needsReconsent: false };
    return {
      purpose,
      status: latest.action,
      since: latest.at,
      noticeVersion: latest.noticeVersion,
      needsReconsent: latest.action === "GRANTED" && latest.noticeVersion !== purpose.noticeVersion,
    };
  });
}

export function isGranted(purposeId: string, purposes: ConsentPurpose[], events: ConsentEvent[]): boolean {
  return effectiveConsents(purposes, events).some(
    (consent) => consent.purpose.id === purposeId && consent.status === "GRANTED"
  );
}

/** The next event for a toggle: a new history row, never an edit of an old one. */
export function toggleConsent(
  purpose: ConsentPurpose,
  current: EffectiveConsent,
  by: string,
  at: Date = new Date()
): ConsentEvent {
  if (purpose.required && current.status === "GRANTED") {
    throw new Error(`${purpose.label} is required for campus placement and cannot be withdrawn here.`);
  }
  return {
    purposeId: purpose.id,
    action: current.status === "GRANTED" ? "WITHDRAWN" : "GRANTED",
    at,
    noticeVersion: purpose.noticeVersion,
    by,
  };
}
