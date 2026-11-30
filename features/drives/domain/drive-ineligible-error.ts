import { AuthorizationError } from "@/lib/auth";
import type { EligibilityChecklist } from "./eligibility-checklist";

/**
 * Thrown by `getDriveDetail` when a drive *is* published to the student's
 * department but the student does not qualify for it.
 *
 * It stays an `AuthorizationError` — the drive's content is still withheld —
 * but it carries the student's own checklist so the page can explain the
 * decision instead of showing a single generic line. A drive that is not
 * published to the student's department throws a plain `AuthorizationError`
 * and reveals nothing, as before.
 *
 * Lives outside the `"use server"` query module, which may export only async
 * functions.
 */
export class DriveIneligibleError extends AuthorizationError {
  constructor(
    message: string,
    readonly checklist: EligibilityChecklist,
    readonly drive: {
      companyName: string;
      roleName: string;
      applicationStartDate: Date;
      applicationDeadline: Date;
    }
  ) {
    super(message);
    this.name = "DriveIneligibleError";
  }
}
