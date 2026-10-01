import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/security/safe-errors";
import { reconcileStudentBans } from "@/features/student-bans/domain/reconcile-opportunities";

export const dynamic = "force-dynamic";

/** Students reconciled per run; the next run continues from the rest. */
const BATCH = 200;

/**
 * Scheduled, idempotent reconciliation of offer-rejection bans — for the one
 * case nothing else triggers: a drive's application window opening by the
 * clock alone. Every other path (issuance, publication, the student's own
 * views, the application gate) reconciles on its own, so correctness never
 * depends on this job; it only keeps the counting order close to real time.
 *
 * Authorization: the deployment's CRON_SECRET as a bearer token, compared in
 * constant time (as `/api/internal/files/cleanup`). Returns counts only.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    // Students with an unwaived ban, least recently reconciled first is not
    // tracked, so take them in id order; each reconcile is cheap and safe.
    const students = await prisma.studentDriveBan.findMany({
      where: { waivedAt: null },
      select: { studentId: true },
      distinct: ["studentId"],
      orderBy: { studentId: "asc" },
      take: BATCH,
    });

    let reconciled = 0;
    let failed = 0;
    for (const { studentId } of students) {
      try {
        await reconcileStudentBans(studentId);
        reconciled += 1;
      } catch (error) {
        failed += 1;
        logSafeError("Scheduled ban reconciliation failed:", error);
      }
    }
    return Response.json({ reconciled, failed }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("Reconciliation failed", { status: 503 });
  }
}
