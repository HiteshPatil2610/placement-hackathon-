import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { purgeTestDepartment, type PurgeOutcome } from "./purge-department";

/**
 * Fixtures for the database integration tests.
 *
 * The test branch is a copy of production, so every test builds its own
 * department under a random code and scopes every assertion to it — the
 * copied rows are never read, changed or counted. Audit rows are append-only:
 * cleanup leaves their actor identities in the isolated test branch. Every
 * test that calls createWorld() must call cleanup(), even after a failure.
 */

const tagOf = () => `IT${randomBytes(3).toString("hex").toUpperCase()}`;

export interface StudentSpec {
  name: string;
  isPending?: boolean;
  optedIn?: boolean;
  batch?: number | null;
  semester?: number | null;
  activeBacklogs?: number;
  email?: string;
}

export async function createWorld() {
  const tag = tagOf();
  const department = await prisma.department.create({
    data: { name: `Integration ${tag}`, code: tag },
  });
  const admin = await prisma.user.create({
    data: {
      clerkId: `it_admin_${tag}`,
      email: `admin.${tag.toLowerCase()}@integration.test`,
      role: "DEPT_ADMIN",
      name: `Admin ${tag}`,
    },
  });

  const studentIds: string[] = [];
  const driveIds: string[] = [];
  const skillIds: string[] = [];

  async function student(spec: StudentSpec) {
    const created = await prisma.student.create({
      data: {
        departmentId: department.id,
        name: spec.name,
        email: spec.email ?? `${spec.name.toLowerCase().replace(/\W+/g, ".")}.${tag.toLowerCase()}@integration.test`,
        rollNumber: `${tag}-${studentIds.length + 1}`,
        isPending: spec.isPending ?? false,
        optedIn: spec.optedIn ?? true,
        expectedPassoutYear: spec.batch === undefined ? 2027 : spec.batch,
        ...(spec.semester === null
          ? {}
          : {
              academic: {
                create: {
                  tenthPercentage: 80,
                  twelfthPercentage: 80,
                  currentCGPA: 8,
                  currentSemester: spec.semester ?? 7,
                  activeBacklogs: spec.activeBacklogs ?? 0,
                },
              },
            }),
      },
    });
    studentIds.push(created.id);
    return created;
  }

  /** A department drive whose application window is open right now. */
  async function openDrive(overrides: Partial<Prisma.DriveUncheckedCreateInput> = {}) {
    const day = 86_400_000;
    const now = Date.now();
    const drive = await prisma.drive.create({
      data: {
        departmentId: department.id,
        isCentralDrive: false,
        companyName: `Acme ${tag}`,
        roleName: "Engineer",
        packageOffered: 8,
        selectionRounds: "[]",
        applicationStartDate: new Date(now - day),
        applicationDeadline: new Date(now + 7 * day),
        nextStageDate: new Date(now + 14 * day),
        applyMethod: "IN_APP",
        minCGPA: 0,
        maxActiveBacklogs: 5,
        ...overrides,
      },
    });
    driveIds.push(drive.id);
    return drive;
  }

  /**
   * Assign a drive to this department and give it the department's instance,
   * PUBLISHED unless told otherwise — what a student needs to see it.
   */
  async function publishDrive(
    driveId: string,
    instance: { status?: "ASSIGNED" | "CONFIGURED" | "PUBLISHED" | "CLOSED" | "CANCELLED"; applicationDeadline?: Date } = {}
  ) {
    await prisma.driveEligibleDepartment.create({ data: { driveId, departmentId: department.id } });
    return prisma.driveDepartmentConfig.create({
      data: {
        driveId,
        departmentId: department.id,
        status: instance.status ?? "PUBLISHED",
        publishedAt: (instance.status ?? "PUBLISHED") === "PUBLISHED" ? new Date() : null,
        applicationDeadline: instance.applicationDeadline ?? null,
      },
    });
  }

  async function apply(studentId: string, driveId: string) {
    return prisma.driveApplication.create({ data: { studentId, driveId } });
  }

  /** An off-campus placement (no application behind it). */
  async function placeManually(studentId: string) {
    return prisma.studentPlacement.create({
      data: {
        studentId,
        source: "MANUAL",
        companyName: `Offcampus ${tag}`,
        roleName: "Analyst",
        placedAt: new Date(),
        recordedById: admin.id,
      },
    });
  }

  function trackSkill(id: string) {
    skillIds.push(id);
  }

  /**
   * Deletes the department and everything under it; one pinned by permanent
   * history (bans, package confirmations) is deactivated instead, so it never
   * shows up in a department filter. The admin account goes only once the
   * department is gone, since history may still name it.
   */
  async function cleanup(): Promise<PurgeOutcome> {
    const outcome = await purgeTestDepartment(prisma, department.id, { extraDriveIds: driveIds });
    if (outcome === "deleted") {
      await prisma.skill.deleteMany({ where: { id: { in: skillIds } } }).catch(() => undefined);
      await deleteUnauditedUsers([admin.id]).catch(() => undefined);
    }
    return outcome;
  }

  return { tag, department, admin, student, openDrive, publishDrive, apply, placeManually, trackSkill, cleanup };
}

export async function deleteUnauditedUsers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const audited = await prisma.auditLog.findMany({
    where: { userId: { in: ids } },
    select: { userId: true },
    distinct: ["userId"],
  });
  const retained = new Set(audited.map((row) => row.userId));
  await prisma.user.deleteMany({ where: { id: { in: ids.filter((id) => !retained.has(id)) } } });
}

export type World = Awaited<ReturnType<typeof createWorld>>;
