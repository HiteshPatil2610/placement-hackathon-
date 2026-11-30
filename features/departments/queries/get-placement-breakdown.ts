"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";

/**
 * Packages and recruiters for the Super Admin's Global Reports.
 *
 * Counts every **active** placement (`revokedAt IS NULL`, the same rule as
 * `placement-status.ts`). Money never leaves Postgres as a number: medians
 * and maxima are computed with NUMERIC there and come back as text
 * ("12.50"), which the page only formats (see `format-package.ts`). A
 * placement with no recorded package counts towards offers but not towards
 * any package figure, and `withPackage` says how many had one, so a median
 * is never presented as covering offers it did not see.
 */

export interface PackageByDepartment {
  departmentId: string;
  offers: number;
  withPackage: number;
  /** INR LPA as text, or null when no offer recorded a package. */
  median: string | null;
  highest: string | null;
}

export interface CompanyOffers {
  company: string;
  offers: number;
  highest: string | null;
}

export interface PlacementBreakdown {
  totalOffers: number;
  withPackage: number;
  median: string | null;
  highest: string | null;
  companiesHiring: number;
  byDepartment: PackageByDepartment[];
  /** The companies with the most active offers, most first (at most 8). */
  topCompanies: CompanyOffers[];
}

export async function getPlacementBreakdown(): Promise<PlacementBreakdown> {
  await requireSuperAdmin();

  const [overall, byDepartment, topCompanies] = await Promise.all([
    prisma.$queryRaw<Array<{ offers: bigint; withPackage: bigint; median: string | null; highest: string | null; companies: bigint }>>`
      SELECT
        COUNT(*)                                                         AS "offers",
        COUNT(p."packageOffered")                                        AS "withPackage",
        (percentile_cont(0.5) WITHIN GROUP (ORDER BY p."packageOffered"))::numeric(10,2)::text AS "median",
        MAX(p."packageOffered")::text                                    AS "highest",
        COUNT(DISTINCT lower(btrim(p."companyName")))                    AS "companies"
      FROM "StudentPlacement" p
      WHERE p."revokedAt" IS NULL
    `,
    prisma.$queryRaw<Array<{ departmentId: string; offers: bigint; withPackage: bigint; median: string | null; highest: string | null }>>`
      SELECT
        s."departmentId"                                                 AS "departmentId",
        COUNT(*)                                                         AS "offers",
        COUNT(p."packageOffered")                                        AS "withPackage",
        (percentile_cont(0.5) WITHIN GROUP (ORDER BY p."packageOffered"))::numeric(10,2)::text AS "median",
        MAX(p."packageOffered")::text                                    AS "highest"
      FROM "StudentPlacement" p
      JOIN "Student" s ON s.id = p."studentId"
      WHERE p."revokedAt" IS NULL
      GROUP BY s."departmentId"
    `,
    prisma.$queryRaw<Array<{ company: string; offers: bigint; highest: string | null }>>`
      SELECT
        MIN(btrim(p."companyName"))                                      AS "company",
        COUNT(*)                                                         AS "offers",
        MAX(p."packageOffered")::text                                    AS "highest"
      FROM "StudentPlacement" p
      WHERE p."revokedAt" IS NULL
      GROUP BY lower(btrim(p."companyName"))
      ORDER BY COUNT(*) DESC, MAX(p."packageOffered") DESC NULLS LAST, MIN(btrim(p."companyName")) ASC
      LIMIT 8
    `,
  ]);

  const n = (value: bigint) => Number(value);
  const totals = overall[0];

  return {
    totalOffers: n(totals?.offers ?? BigInt(0)),
    withPackage: n(totals?.withPackage ?? BigInt(0)),
    median: totals?.median ?? null,
    highest: totals?.highest ?? null,
    companiesHiring: n(totals?.companies ?? BigInt(0)),
    byDepartment: byDepartment.map((row) => ({
      departmentId: row.departmentId,
      offers: n(row.offers),
      withPackage: n(row.withPackage),
      median: row.median,
      highest: row.highest,
    })),
    topCompanies: topCompanies.map((row) => ({ company: row.company, offers: n(row.offers), highest: row.highest })),
  };
}
