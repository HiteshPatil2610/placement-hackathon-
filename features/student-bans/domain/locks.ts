import type { Prisma } from "@prisma/client";

/**
 * Row locks shared by every path that changes whether a student may apply.
 *
 * Lock order, everywhere: the institution settings row (issuance only), then
 * the student, then the ban. Placement creation and revocation, ban issuance,
 * adjustment and waiver, reconciliation, and the final application gate all
 * take the student lock first thing inside their transaction, so they commit
 * in a single order: an application racing an offer-rejection sees either the
 * ban or none of it, never a stale "not placed, not banned" read.
 *
 * Never hold these while doing network work (notifications are written in the
 * same transaction as rows, never sent over the network from inside one).
 */

/** Lock one student's row until the transaction ends. Returns false if absent. */
export async function lockStudent(tx: Prisma.TransactionClient, studentId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Student" WHERE "id" = ${studentId} FOR UPDATE
  `;
  return rows.length === 1;
}

/**
 * Serialize ban issuance against a policy save. Issuance takes a shared lock
 * (many issues at once are fine); saving the policy takes an exclusive one,
 * so an issue and a save commit in a deterministic order and the count a ban
 * records is the count that was in force when it committed.
 */
export async function lockBanPolicy(
  tx: Prisma.TransactionClient,
  mode: "share" | "update"
): Promise<void> {
  if (mode === "update") {
    await tx.$queryRaw`SELECT "id" FROM "InstitutionSettings" WHERE "id" = 'institution' FOR UPDATE`;
  } else {
    await tx.$queryRaw`SELECT "id" FROM "InstitutionSettings" WHERE "id" = 'institution' FOR SHARE`;
  }
}

/** Lock one ban row (after the student). */
export async function lockBan(tx: Prisma.TransactionClient, banId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "StudentDriveBan" WHERE "id" = ${banId} FOR UPDATE
  `;
  return rows.length === 1;
}

/**
 * Interactive-transaction options for the ban paths. They take row locks and
 * run several statements (a reconcile reads the student, the candidate drives
 * and the ledger), so the 5 s Prisma default is too tight over a remote
 * database; a lock wait beyond `maxWait` still fails cleanly.
 */
export const BAN_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const;
