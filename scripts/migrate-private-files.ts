/**
 * Move files written before SEC-003 out of public storage (one-off, per
 * environment, after deploying the private-files change and applying
 * migration 20261007000000_stored_files).
 *
 * Usage:
 *   npx tsx scripts/migrate-private-files.ts                               # dry run: counts only
 *   npx tsx scripts/migrate-private-files.ts --production                   # production dry run
 *   npx tsx scripts/migrate-private-files.ts --production --archive-only    # local Blob backup
 *   npx tsx scripts/migrate-private-files.ts <super-admin-email> --production --confirm  # apply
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
 * A confirmed run archives every affected public object and a URL/hash
 * manifest under git-ignored backups/ before writing or deleting anything.
 * Never prints a URL (a public Blob URL is a bearer link): ids and counts only.
 */
import { config } from "dotenv";
import { resolve } from "path";

// .env.local deliberately points at the isolated test branch. Production
// migration must opt in to .env and receive Blob tokens through the process
// environment; otherwise local development settings take precedence.
const production = process.argv.includes("--production");
config({ path: resolve(process.cwd(), ".env"), override: true });
if (!production) config({ path: resolve(process.cwd(), ".env.local"), override: true });

import { list, del } from "@vercel/blob";
import type { PrismaClient } from "@prisma/client";
import type { MigrationOutcome } from "@/lib/files/legacy-files";
import { readBoundedBytes } from "@/lib/files/bounded-read";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Load the chosen environment before importing Prisma, whose client captures
// DATABASE_URL when its module is evaluated.
let prisma: PrismaClient | undefined;

const PRIVATE_PREFIXES = ["student-documents/", "profile-photos/", "imports/", "announcements/"];

function fail(message: string): never {
  console.error(`Refused: ${message}`);
  process.exit(1);
}

async function download(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url, { redirect: "error" });
    if (!response.ok) return null;
    return await readBoundedBytes(response.body, 5 * 1024 * 1024);
  } catch {
    return null;
  }
}

async function archivePublicObjects(urls: Set<string>): Promise<string> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const directory = resolve(process.cwd(), "backups", `pre-private-files-blobs-${stamp}`);
  await mkdir(directory, { recursive: true });
  const manifest: { file: string; url: string; sha256: string; size: number }[] = [];
  let index = 0;
  for (const url of urls) {
    const response = await fetch(url, { redirect: "error" });
    if (!response.ok) throw new Error(`Could not archive public object ${index + 1} (HTTP ${response.status})`);
    const bytes = await readBoundedBytes(response.body, 25 * 1024 * 1024);
    const file = `${String(++index).padStart(4, "0")}.bin`;
    await writeFile(join(directory, file), bytes, { flag: "wx" });
    manifest.push({ file, url, sha256: createHash("sha256").update(bytes).digest("hex"), size: bytes.length });
  }
  await writeFile(join(directory, "manifest.json"), JSON.stringify(manifest, null, 2), { flag: "wx" });
  return directory;
}

async function main() {
  ({ prisma } = await import("@/lib/prisma"));
  const { findLegacyFiles, migrateLegacyFile } = await import("@/lib/files/legacy-files");
  const [actorEmail] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const confirm = process.argv.includes("--confirm");
  if (confirm && !actorEmail) fail("usage: npx tsx scripts/migrate-private-files.ts <super-admin-email> --confirm");
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) fail("BLOB_READ_WRITE_TOKEN is not set.");
  if (confirm && !process.env.BLOB_PRIVATE_READ_WRITE_TOKEN) fail("BLOB_PRIVATE_READ_WRITE_TOKEN is not set.");

  let actorId: string | undefined;
  if (confirm) {
    const actor = await prisma.user.findFirst({
      where: { email: { equals: actorEmail!.trim(), mode: "insensitive" } },
      select: { id: true, role: true, disabledAt: true },
    });
    if (!actor || actor.role !== "SUPER_ADMIN" || actor.disabledAt) fail(`${actorEmail} is not an active Super Admin.`);
    actorId = actor.id;
  }

  // 1. Referenced legacy files.
  const legacy = await findLegacyFiles();
  const byColumn = new Map<string, number>();
  for (const entry of legacy) byColumn.set(`${entry.table}.${entry.column}`, (byColumn.get(`${entry.table}.${entry.column}`) ?? 0) + 1);
  console.log(`Legacy public files referenced by records: ${legacy.length}`);
  for (const [column, count] of byColumn) console.log(`  ${column}: ${count}`);

  if (confirm || process.argv.includes("--archive-only")) {
    // Archive every object this run may delete before the first write. The
    // ignored local backup contains sensitive URLs and must be kept private.
    const urls = new Set(legacy.map((entry) => entry.url));
    for (const prefix of PRIVATE_PREFIXES) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000, token });
        for (const blob of page.blobs) urls.add(blob.url);
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    }
    const directory = await archivePublicObjects(urls);
    console.log(`Archived ${urls.size} public objects locally under ${directory}.`);
  }

  const outcomes: Record<MigrationOutcome, string[]> = {
    migrated: [],
    "changed-meanwhile": [],
    "not-allowed-type": [],
    "download-failed": [],
  };
  if (confirm) {
    for (const entry of legacy) {
      const outcome = await migrateLegacyFile(entry, { fallbackUploaderId: actorId!, download });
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

  // Public company branding is intentionally excluded from deletion here.
  // Show its inventory so abandoned logo uploads can be reviewed separately.
  const logoRefs = new Set((await prisma.drive.findMany({ select: { companyLogoUrl: true } }))
    .map((drive) => drive.companyLogoUrl).filter((url): url is string => Boolean(url)));
  let logos = 0;
  let unusedLogos = 0;
  let logoCursor: string | undefined;
  do {
    const page = await list({ prefix: "company-logos/", cursor: logoCursor, limit: 1000, token });
    logos += page.blobs.length;
    unusedLogos += page.blobs.filter((blob) => !logoRefs.has(blob.url)).length;
    logoCursor = page.hasMore ? page.cursor : undefined;
  } while (logoCursor);
  console.log(`Public company logos: ${logos} (${unusedLogos} unreferenced; review only)`);

  if (!confirm) console.log("\nNo database or Blob objects changed. Re-run with --confirm to apply.");
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error("migrate-private-files failed:", error instanceof Error ? error.message : error);
  await prisma?.$disconnect();
  process.exit(1);
});
