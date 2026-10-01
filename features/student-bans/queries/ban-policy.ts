import { prisma } from "@/lib/prisma";
import { INSTITUTION_SETTINGS_ID } from "@/features/settings/queries/get-settings";
import { logSafeError } from "@/lib/security/safe-errors";

/**
 * Reading the offer-rejection ban policy. Not a server action: it is called
 * only from server components and actions that have already authorized the
 * viewer (Super Admin settings, a department admin's roster and dialogs).
 */

export interface BanPolicyView {
  count: number;
  version: number;
  updatedAt: Date | null;
  updatedByName: string | null;
}

const who = (user: { name: string | null; email: string } | null) =>
  user ? user.name ?? user.email : null;

/** The institution policy, or null if it cannot be read (never a made-up count). */
export async function readBanPolicy(): Promise<BanPolicyView | null> {
  try {
    const row = await prisma.institutionSettings.findUnique({
      where: { id: INSTITUTION_SETTINGS_ID },
      select: {
        defaultOfferRejectionBanCount: true,
        banPolicyVersion: true,
        banPolicyUpdatedAt: true,
        banPolicyUpdatedBy: { select: { name: true, email: true } },
      },
    });
    if (!row) return null;
    return {
      count: row.defaultOfferRejectionBanCount,
      version: row.banPolicyVersion,
      updatedAt: row.banPolicyUpdatedAt,
      updatedByName: who(row.banPolicyUpdatedBy),
    };
  } catch (error) {
    logSafeError("readBanPolicy failed:", error);
    return null;
  }
}

