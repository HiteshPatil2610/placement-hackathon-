import type { PrismaClient } from "@prisma/client";
import {
  STORED_URL_COLUMNS,
  findUnsafeUrls,
  storedUrlProblem,
  type StoredUrlColumn,
  type UnsafeUrlFinding,
} from "./stored-url-scan";

/**
 * The database side of the SEC-001 legacy-data cleanup, shared by
 * `scripts/scan-unsafe-urls.ts` and its integration test. Values are only
 * ever classified — never logged, returned, followed or rendered.
 */

/** Prisma delegates, looked up by model name without widening to `any`. */
type Delegate = {
  findMany(args: unknown): Promise<Record<string, unknown>[]>;
  findUnique(args: unknown): Promise<Record<string, unknown> | null>;
  update(args: unknown): Promise<unknown>;
};
const delegate = (client: unknown, model: StoredUrlColumn["model"]) =>
  (client as Record<string, Delegate>)[model];

export interface ColumnScan {
  target: StoredUrlColumn;
  stored: number;
  findings: UnsafeUrlFinding[];
}

/** Read-only: every stored user-supplied URL column, with its unsafe rows. */
export async function scanStoredUrls(client: PrismaClient): Promise<ColumnScan[]> {
  const results: ColumnScan[] = [];
  for (const target of STORED_URL_COLUMNS) {
    const rows = await delegate(client, target.model).findMany({
      where: { [target.column]: { not: null } },
      select: { id: true, [target.column]: true },
    });
    results.push({
      target,
      stored: rows.length,
      findings: findUnsafeUrls(
        target,
        rows.map((row) => ({ id: String(row.id), value: (row[target.column] as string | null) ?? null }))
      ),
    });
  }
  return results;
}

/**
 * Set exactly these unsafe values to NULL, in one transaction. Each row is
 * re-checked inside it, so a value that was fixed since the scan is left
 * alone. Only the one column changes; the row and its other columns stay.
 * Returns how many values were cleared.
 */
export async function nullifyUnsafeUrls(
  client: PrismaClient,
  findings: UnsafeUrlFinding[]
): Promise<number> {
  return client.$transaction(async (tx) => {
    let cleared = 0;
    for (const finding of findings) {
      const model = delegate(tx, finding.model);
      const row = await model.findUnique({ where: { id: finding.id }, select: { [finding.column]: true } });
      if (!row || !storedUrlProblem(row[finding.column] as string | null)) continue;
      await model.update({ where: { id: finding.id }, data: { [finding.column]: null } });
      cleared++;
    }
    return cleared;
  });
}
