/** Safe serialized evidence from the exact NUMERIC comparison in PostgreSQL. */
export interface PackageDecision {
  studentId: string;
  driveId: string;
  placed: boolean;
  enabled: boolean;
  version: number;
  multiplier: string;
  baseline: string | null;
  threshold: string | null;
  candidate: string | null;
  placementIds: string[];
  code: 'UNPLACED' | 'PLACED_UPGRADE_DISABLED' | 'CURRENT_PACKAGE_UNCONFIRMED' |
    'DRIVE_PACKAGE_UNCONFIRMED' | 'PACKAGE_NOT_ABOVE_THRESHOLD' | 'PACKAGE_UPGRADE_ALLOWED';
}

export function packagePermission(decision: PackageDecision | undefined) {
  return decision?.code === 'UNPLACED' || decision?.code === 'PACKAGE_UPGRADE_ALLOWED';
}

export function packageReason(decision: PackageDecision | undefined): string {
  switch (decision?.code) {
    case 'PACKAGE_UPGRADE_ALLOWED':
      return `Higher-package opportunity: ${decision.candidate} LPA is above ${decision.threshold} LPA (${decision.baseline} × ${decision.multiplier}).`;
    case 'CURRENT_PACKAGE_UNCONFIRMED':
      return 'Your active placement package needs confirmation as annual INR CTC. Contact your department admin.';
    case 'DRIVE_PACKAGE_UNCONFIRMED':
      return 'This drive’s annual INR CTC has not been confirmed for higher-package applications.';
    case 'PACKAGE_NOT_ABOVE_THRESHOLD':
      return `This drive offers ${decision.candidate} LPA. You need a package strictly above ${decision.threshold} LPA (${decision.baseline} × ${decision.multiplier}). Equal packages do not qualify.`;
    default:
      return 'You are placed. Higher-package opportunities are currently disabled or could not be verified.';
  }
}

/** Missing evidence never grants a placed-student exception. */
export function admittedSelection(snapshot: { origin: string; payload: string } | null): boolean {
  if (!snapshot) return false;
  try {
    const value = JSON.parse(snapshot.payload);
    if (snapshot.origin === 'BACKFILL') return true;
    return value.origin === 'SUBMISSION' && value.eligibility?.eligible === true;
  } catch { return false; }
}
