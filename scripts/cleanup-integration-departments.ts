/**
 * Remove the departments integration tests left behind on the test branch.
 *
 * A test department is matched exactly as tests/integration/fixtures.ts makes
 * it — both must hold, so no real department can match:
 *
 *   code   "IT" followed by 6 upper-case hex characters (e.g. IT06FE06)
 *   name   starts with "Integration "
 *
 * Each one is deleted with everything under it, or — when permanent history
 * (offer-rejection bans, package confirmations) pins it — deactivated, which
 * hides it from every department filter. See tests/integration/purge-department.ts.
 *
 * Usage:
 *   npx tsx scripts/cleanup-integration-departments.ts             dry run
 *   npx tsx scripts/cleanup-integration-departments.ts --execute   apply
 *
 * The database is INTEGRATION_DATABASE_URL from .env.integration.local (the
 * test branch). Pass --database-url <url> to point elsewhere; .env's
 * DATABASE_URL (production) is never used implicitly.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { purgeTestDepartment, type PurgeOutcome } from "../tests/integration/purge-department";

const args = process.argv.slice(2);
const execute = args.includes("--execute");
const urlIndex = args.indexOf("--database-url");

function integrationUrl(): string | undefined {
  try {
    const file = readFileSync(resolve(process.cwd(), ".env.integration.local"), "utf8");
    return file.match(/^INTEGRATION_DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m)?.[1];
  } catch {
    return undefined;
  }
}

const url = urlIndex !== -1 ? args[urlIndex + 1] : integrationUrl();
if (!url) {
  console.error("No database: set INTEGRATION_DATABASE_URL in .env.integration.local or pass --database-url.");
  process.exit(1);
}

const TEST_CODE = /^IT[0-9A-F]{6}$/;
const prisma = new PrismaClient({ datasources: { db: { url } } });

async function main() {
  console.log(`\n${execute ? "EXECUTING" : "DRY RUN"} against ${new URL(url!).hostname}\n`);

  const candidates = await prisma.department.findMany({
    where: { code: { startsWith: "IT" }, name: { startsWith: "Integration " } },
    select: { id: true, code: true, name: true, isActive: true },
    orderBy: { code: "asc" },
  });
  const targets = candidates.filter((dept) => TEST_CODE.test(dept.code));

  if (targets.length === 0) {
    console.log("No leftover integration-test departments.");
    return;
  }

  const results: Record<PurgeOutcome, string[]> = { deleted: [], deactivated: [] };
  for (const dept of targets) {
    const outcome = await purgeTestDepartment(prisma, dept.id, { dryRun: !execute });
    results[outcome].push(dept.code);
    console.log(`${execute ? "" : "would be "}${outcome.padEnd(11)} ${dept.code}  (${dept.name})`);
  }

  console.log(
    `\n${targets.length} test departments: ${results.deleted.length} ${execute ? "deleted" : "deletable"}, ` +
      `${results.deactivated.length} ${execute ? "deactivated" : "to deactivate"} (pinned by permanent history).`
  );
  if (!execute) console.log("Dry run: nothing changed. Re-run with --execute to apply.");
}

main()
  .catch((error) => {
    console.error("\nFAILED:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
