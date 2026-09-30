import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";

let world: World;
let auditId: string;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  await world?.cleanup();
});

describe("AuditLog database append-only guarantee", () => {
  it("permits an audit insert with actor, action, time, target and result", async () => {
    const row = await prisma.auditLog.create({ data: {
      userId: world.admin.id,
      action: "CREATE",
      result: "SUCCESS",
      entityType: "Department",
      entityId: world.department.id,
    } });
    auditId = row.id;
    expect(row).toMatchObject({ userId: world.admin.id, action: "CREATE", result: "SUCCESS", entityId: world.department.id });
    expect(row.createdAt).toBeInstanceOf(Date);
  });

  it("rejects direct Prisma update and delete", async () => {
    await expect(prisma.auditLog.update({ where: { id: auditId }, data: { action: "DELETE" } })).rejects.toThrow();
    await expect(prisma.auditLog.delete({ where: { id: auditId } })).rejects.toThrow();
    expect(await prisma.auditLog.findUnique({ where: { id: auditId } })).toMatchObject({ action: "CREATE" });
  });

  it("rejects raw SQL update and delete with the application database role", async () => {
    await expect(prisma.$executeRaw`UPDATE "AuditLog" SET "action" = 'DELETE' WHERE "id" = ${auditId}`).rejects.toThrow();
    await expect(prisma.$executeRaw`DELETE FROM "AuditLog" WHERE "id" = ${auditId}`).rejects.toThrow();
    expect(await prisma.auditLog.findUnique({ where: { id: auditId } })).toMatchObject({ action: "CREATE" });
  });

  it("rejects TRUNCATE, with an unconditional rollback safeguard", async () => {
    await expect(prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('TRUNCATE "AuditLog"');
      throw new Error("rollback safeguard");
    })).rejects.toThrow(/append-only/);
    expect(await prisma.auditLog.findUnique({ where: { id: auditId } })).not.toBeNull();
  });
});
