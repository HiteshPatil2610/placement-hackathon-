/**
 * What a signed-in student may see before they have a `Student` record.
 *
 * A `Student` row exists only once the student's details matched the roster
 * or a department admin approved their access request. Until then every
 * student page shows the gate instead — the registration form, or the
 * "waiting for approval" screen — and no navigation into the dashboard.
 */
export type StudentAccessGate =
  | { kind: "open" }
  | { kind: "register" }
  | {
      kind: "awaiting";
      email: string;
      departmentName: string;
      submittedAt: Date;
      /** Present when a department admin declined the request. */
      rejectedReason: string | null;
    };

export interface AccessRequestSnapshot {
  status: "PENDING" | "APPROVED" | "REJECTED";
  misNumber: string | null;
  email: string;
  createdAt: Date;
  reviewNote: string | null;
  department: { name: string };
}

export const DEFAULT_REJECTED_REASON =
  "Your department admin declined this request. Contact them for details.";

export function decideStudentAccessGate(
  hasStudentRecord: boolean,
  request: AccessRequestSnapshot | null
): StudentAccessGate {
  if (hasStudentRecord) return { kind: "open" };

  // A pending request made before MIS verification cannot be approved as
  // it stands; the student verifies again, with their MIS number.
  const needsReverification = request?.status === "PENDING" && request.misNumber === null;

  if (request && request.status !== "APPROVED" && !needsReverification) {
    return {
      kind: "awaiting",
      email: request.email,
      departmentName: request.department.name,
      submittedAt: request.createdAt,
      rejectedReason:
        request.status === "REJECTED" ? request.reviewNote ?? DEFAULT_REJECTED_REASON : null,
    };
  }

  return { kind: "register" };
}
