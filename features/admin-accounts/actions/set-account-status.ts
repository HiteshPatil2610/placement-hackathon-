"use server";

import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSuperAdmin, AuthorizationError } from "@/lib/auth";
import { endAllSessions } from "../domain/end-sessions";
import {
  AccountStatusError,
  deactivateAccount,
  reactivateAccount,
} from "../domain/account-deactivation";

/**
 * Deactivating and restoring a CampusHire account — any role, including a
 * Super Admin (SEC-002). Deactivation deletes nothing; it sets
 * `User.disabledAt`, which `lib/auth.ts` refuses on every request, and ends
 * the account's live Clerk sessions so it is signed out everywhere now.
 *
 * Guards (domain/account-deactivation.ts): a Super Admin cannot deactivate
 * themselves, and the last active Super Admin cannot be deactivated.
 *
 * Authorization: SUPER_ADMIN only.
 */

const deactivateSchema = z.object({
  userId: z.string().min(1),
  reason: z.string().trim().max(500).optional(),
});
const reactivateSchema = z.object({ userId: z.string().min(1) });

export type AccountStatusResult =
  | { success: true; message: string }
  | { success: false; error: string };

function revalidateAccountViews() {
  revalidatePath("/super-admin-dashboard/admins");
  revalidatePath("/super-admin-dashboard/students");
}

/** Deactivate an account, keeping everything it did and owns. */
export async function deactivateUserAccount(
  input: z.infer<typeof deactivateSchema>
): Promise<AccountStatusResult> {
  try {
    const superAdmin = await requireSuperAdmin();
    const validated = deactivateSchema.safeParse(input);
    if (!validated.success) return { success: false, error: "Invalid input" };

    const account = await deactivateAccount({
      actorId: superAdmin.id,
      targetUserId: validated.data.userId,
      reason: validated.data.reason,
    });

    const sessions = await endAllSessions(account.clerkId);
    revalidateAccountViews();

    return {
      success: true,
      message:
        `${account.email} is deactivated. Nothing was deleted. ` +
        (sessions.failed
          ? "Some sessions could not be ended at Clerk; the account is refused on every request regardless."
          : `Signed out of ${sessions.ended} active session${sessions.ended === 1 ? "" : "s"}.`),
    };
  } catch (error) {
    if (error instanceof AccountStatusError || error instanceof AuthorizationError) {
      return { success: false, error: safeClientError(error).message };
    }
    logSafeError("deactivateUserAccount error:", error);
    return { success: false, error: "Could not deactivate this account. Please try again." };
  }
}

/** Restore an account a Super Admin deactivated. */
export async function reactivateUserAccount(
  input: z.infer<typeof reactivateSchema>
): Promise<AccountStatusResult> {
  try {
    const superAdmin = await requireSuperAdmin();
    const validated = reactivateSchema.safeParse(input);
    if (!validated.success) return { success: false, error: "Invalid input" };

    const account = await reactivateAccount({ actorId: superAdmin.id, targetUserId: validated.data.userId });
    revalidateAccountViews();
    return { success: true, message: `${account.email} can sign in again.` };
  } catch (error) {
    if (error instanceof AccountStatusError || error instanceof AuthorizationError) {
      return { success: false, error: safeClientError(error).message };
    }
    logSafeError("reactivateUserAccount error:", error);
    return { success: false, error: "Could not reactivate this account. Please try again." };
  }
}
