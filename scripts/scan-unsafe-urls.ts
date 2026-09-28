/**
 * SEC-001 legacy data: find stored user-supplied URLs that are not http(s).
 *
 * Usage:
 *   npx tsx scripts/scan-unsafe-urls.ts                       # report only (default)
 *   npx tsx scripts/scan-unsafe-urls.ts --nullify --confirm   # clear the unsafe values
 *
 * Report mode reads only. It prints, per column, how many values are unsafe
 * and each row's id with the kind of problem ("javascript", "data",
 * "malformed", …). It never prints a stored value, so the report cannot be
 * used to click or copy a payload.
 *
 * `--nullify --confirm` sets exactly those values to NULL, in one
 * transaction, re-checking each row inside it (lib/security/unsafe-url-cleanup.ts).
 * Nothing else changes: the row, and every other column, stays. Both flags
 * are required so a typo cannot write. Run the report first and keep its
 * output — once cleared, a value cannot be recovered except from a database
 * backup (`npm run db:backup`).
 *
 * Every screen already refuses to link a non-http(s) value (SafeLink), so a
 * value this finds is inert in the app; clearing it is housekeeping, not the
 * fix.
 */
import { config } from "dotenv";
import { resolve } from "path";

// Same env precedence as the other scripts: .env, then .env.local, both
// overriding the shell.
config({ path: resolve(process.cwd(), ".env"), override: true });
config({ path: resolve(process.cwd(), ".env.local"), override: true });

import { prisma } from "@/lib/prisma";
import { nullifyUnsafeUrls, scanStoredUrls } from "@/lib/security/unsafe-url-cleanup";

async function main() {
  const args = new Set(process.argv.slice(2));
  const wantsNullify = args.has("--nullify");
  if (wantsNullify && !args.has("--confirm")) {
    console.error("--nullify changes data. Run the report first, then add --confirm.");
    process.exit(1);
  }

  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? "").hostname.split(".")[0];
    } catch {
      return "(unknown)";
    }
  })();
  console.log(`Database endpoint: ${host}`);
  console.log(`Mode: ${wantsNullify ? "NULLIFY unsafe values" : "report only (no writes)"}\n`);

  const columns = await scanStoredUrls(prisma);
  for (const { target, stored, findings } of columns) {
    console.log(
      `${`${target.model}.${target.column}`.padEnd(40)} ${String(stored).padStart(6)} stored   ${findings.length} unsafe`
    );
  }

  const findings = columns.flatMap((column) => column.findings);
  console.log(`\n${findings.length} unsafe value(s).`);
  for (const finding of findings) {
    console.log(`  ${finding.model}.${finding.column}  id=${finding.id}  problem=${finding.problem}`);
  }

  if (wantsNullify && findings.length > 0) {
    const cleared = await nullifyUnsafeUrls(prisma, findings);
    console.log(`\nCleared ${cleared} value(s) (set to NULL). Rows and other columns unchanged.`);
  }
}

main()
  .catch((error) => {
    console.error("Scan failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
