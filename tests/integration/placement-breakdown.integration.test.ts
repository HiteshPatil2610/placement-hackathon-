import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";

/**
 * Packages and recruiters on Global Reports, by real SQL: medians and maxima
 * computed in Postgres NUMERIC, revoked offers excluded, company names
 * grouped regardless of case and spacing, and offers without a package
 * counted as offers but never as package figures.
 */

vi.mock("@/lib/auth", () => ({
  requireSuperAdmin: vi.fn(async () => ({ id: "it-super", role: "SUPER_ADMIN" })),
  AuthorizationError: class AuthorizationError extends Error {},
}));

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import { getPlacementBreakdown } from "@/features/departments/queries/get-placement-breakdown";

let world: World;
let before: Awaited<ReturnType<typeof getPlacementBreakdown>>;
const company = (name: string) => `${name} ${Date.now()}`;
const ACME = company("Acme Analytics");

beforeAll(async () => {
  before = await getPlacementBreakdown();
  world = await createWorld();
  const place = async (name: string, lpa: string | null, revoked = false) => {
    const student = await world.student({ name: `Placed ${name} ${lpa}` });
    await prisma.studentPlacement.create({
      data: {
        studentId: student.id,
        source: "MANUAL",
        companyName: name,
        roleName: "Analyst",
        packageOffered: lpa === null ? null : new Prisma.Decimal(lpa),
        placedAt: new Date(),
        recordedById: world.admin.id,
        ...(revoked ? { revokedAt: new Date(), revokedById: world.admin.id, revokeReason: "Recorded by mistake" } : {}),
      },
    });
  };
  await place(ACME, "6.00");
  await place(`  ${ACME.toUpperCase()} `, "9.00"); // same company, different case and spacing
  await place(ACME, "30.00", true); // revoked: must not count anywhere
  await place(company("Beta Labs"), "12.50");
  await place(company("Gamma Works"), null); // an offer without a package
});

afterAll(async () => {
  await world?.cleanup();
});

describe("placement breakdown", () => {
  it("computes this department's median and highest from active offers with a package", async () => {
    const after = await getPlacementBreakdown();
    const mine = after.byDepartment.find((row) => row.departmentId === world.department.id);
    expect(mine).toEqual({
      departmentId: world.department.id,
      offers: 4,
      withPackage: 3,
      median: "9.00",
      highest: "12.50",
    });
  });

  it("groups a company regardless of case and spacing, and never counts revoked offers", async () => {
    const after = await getPlacementBreakdown();
    const acme = after.topCompanies.find((row) => row.company.toLowerCase() === ACME.toLowerCase());
    expect(acme).toMatchObject({ offers: 2, highest: "9.00" });
  });

  it("adds exactly the new active offers and companies to the totals", async () => {
    const after = await getPlacementBreakdown();
    expect(after.totalOffers - before.totalOffers).toBe(4);
    expect(after.withPackage - before.withPackage).toBe(3);
    expect(after.companiesHiring - before.companiesHiring).toBe(3);
  });
});
