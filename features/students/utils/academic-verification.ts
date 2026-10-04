/**
 * Whether a student's academic record is department-confirmed: the exact
 * current version was attested by a department admin. Anything else is
 * self-reported (or rejected), and applications built on it are provisional —
 * they can move through recruitment, but final selection is refused until
 * the record is verified (see `move-application.ts`).
 */
export function isAcademicRecordConfirmed(
  academic: {
    verificationStatus: string;
    dataSource: string;
    version: number;
    verifiedVersion: number | null;
  } | null | undefined
): boolean {
  return (
    academic?.verificationStatus === "VERIFIED" &&
    academic.dataSource === "ADMIN_ATTESTATION" &&
    academic.verifiedVersion === academic.version
  );
}
