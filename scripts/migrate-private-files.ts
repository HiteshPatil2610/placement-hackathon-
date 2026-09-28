/**
 * Move files written before SEC-003 out of public storage (one-off, per
 * environment, after deploying the private-files change and applying
 * migration 20261007000000_stored_files).
 *
 * Usage:
 *   npx tsx scripts/migrate-private-files.ts <super-admin-email>            # dry run: counts only
 *   npx tsx scripts/migrate-private-files.ts <super-admin-email> --confirm  # apply
 *
 * 1. Every profile / announcement column that still holds a public Blob URL
 *    of this project's store: downloaded, type-checked from the bytes, stored
 *    privately, the column swapped to /api/files/<id> (only if unchanged), the
 *    public object deleted. A file that is not an allowed type is reported by
 *    row id and left alone.
 * 2. Public objects under the private prefixes (student-documents/,
 *    profile-photos/, imports/, announcements/) that no column references any
 *    more — replaced files and abandoned imports from before — are deleted.
 *
 * Never prints a URL (a public Blob URL is a bearer link): ids and counts only.
 */
import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env"), override: true });
config({ path: resolve(process.cwd(), ".env.local"), override: true });

import { list, del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { findLegacyFiles, migrateLegacyFile, type MigrationOutcome } from "@/lib/files/legacy-files";

const PRIVATE_PREFIXES = ["student-documents/", "profile-photos/", "imports/", "announcements/"];

function fail(message: string): never {
  console.error(`Refused: ${message}`);
  process.exit(1);
}

async function download(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url, { redirect: "error" });
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

async function main() {
  const [actorEmail] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const confirm = process.argv.includes("--confirm");
  if (!actorEmail) fail("usage: npx tsx scripts/migrate-private-files.ts <super-admin-email> [--confirm]");
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) fail("BLOB_READ_WRITE_TOKEN is not set.");

  const actor = await prisma.user.findFirst({
    where: { email: { equals: actorEmail.trim(), mode: "insensitive" } },
    select: { id: true, role: true, disabledAt: true },
  });
  if (!actor || actor.role !== "SUPER_ADMIN" || actor.disabledAt) fail(`${actorEmail} is not an active Super Admin.`);

  // 1. Referenced legacy files.
  const legacy = await findLegacyFiles();
  const byColumn = new Map<string, number>();
  for (const entry of legacy) byColumn.set(`${entry.table}.${entry.column}`, (byColumn.get(`${entry.table}.${entry.column}`) ?? 0) + 1);
  console.log(`Legacy public files referenced by records: ${legacy.length}`);
  for (const [column, count] of byColumn) console.log(`  ${column}: ${count}`);

  const outcomes: Record<MigrationOutcome, string[]> = {
    migrated: [],
    "changed-meanwhile": [],
    "not-allowed-type": [],
    "download-failed": [],
  };
  if (confirm) {
    for (const entry of legacy) {
      const outcome = await migrateLegacyFile(entry, { fallbackUploaderId: actor.id, download });
      outcomes[outcome].push(`${entry.table}:${entry.rowId}.${entry.column}`);
    }
    for (const [outcome, rows] of Object.entries(outcomes)) {
      console.log(`  ${outcome}: ${rows.length}${outcome !== "migrated" && rows.length ? ` → ${rows.join(", ")}` : ""}`);
    }
  }

  // 2. Unreferenced public objects under the private prefixes.
  const stillReferenced = new Set((await findLegacyFiles()).map((entry) => entry.url));
  let orphans = 0;
  let deleted = 0;
  for (const prefix of PRIVATE_PREFIXES) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000, token });
      const unreferenced = page.blobs.filter((blob) => !stillReferenced.has(blob.url));
      orphans += unreferenced.length;
      if (confirm && unreferenced.length) {
        await del(unreferenced.map((blob) => blob.url), { token });
        deleted += unreferenced.length;
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  console.log(`Unreferenced public objects under private prefixes: ${orphans}${confirm ? ` (deleted ${deleted})` : ""}`);

  if (!confirm) console.log("\nDry run — nothing changed. Re-run with --confirm to apply.");
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error("migrate-private-files failed:", error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
