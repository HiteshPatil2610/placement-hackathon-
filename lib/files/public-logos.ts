import { logSafeError } from "@/lib/security/safe-errors";
import { prisma } from "@/lib/prisma";
import { deleteOwnPublicObject, isOwnPublicBlobUrl } from "./storage";

/** A public logo can be shared by drives. Remove it only after a successful
 * save stopped referencing it and no other drive still does. */
export async function releaseUnusedPublicLogo(previous: string | null, current: string | null): Promise<void> {
  if (!previous || previous === current || !isOwnPublicBlobUrl(previous)) return;
  if (!new URL(previous).pathname.startsWith("/company-logos/")) return;
  try {
    const inUse = await prisma.drive.findFirst({ where: { companyLogoUrl: previous }, select: { id: true } });
    if (!inUse) await deleteOwnPublicObject(previous);
  } catch {
    logSafeError("Company logo cleanup failed");
  }
}
