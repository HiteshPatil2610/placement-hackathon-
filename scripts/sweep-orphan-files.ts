/**
 * Delete private files that were uploaded but never saved into a record
 * (SEC-003): roster imports older than an hour that were never committed, and
 * any other upload older than a day that no form save attached.
 *
 * The app already sweeps a small batch after every upload; this runs the same
 * sweep to completion, e.g. from a cron.
 *
 * Usage: npx tsx scripts/sweep-orphan-files.ts
 */
import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env"), override: true });
config({ path: resolve(process.cwd(), ".env.local"), override: true });

import { prisma } from "@/lib/prisma";
import { sweepExpiredFiles } from "@/lib/files/stored-files";

async function main() {
  let total = 0;
  for (let round = 0; round < 400; round++) {
    const released = await sweepExpiredFiles(new Date(), 50);
    total += released;
    if (released === 0) break;
  }
  console.log(`Released ${total} unattached file(s).`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error("sweep-orphan-files failed:", error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
