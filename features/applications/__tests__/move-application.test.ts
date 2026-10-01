import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * `moveApplication` itself — the one implementation behind single and bulk
 * moves. The dry run (a bulk move's validation pass) must judge exactly like
 * a real move and must write nothing.
 */

vi.mock("@/lib/prisma", () => ({
  prisma: {
 $queryRaw: vi.fn(async () => []),
 packageConfirmation: { findFirst: vi.fn(async () => null), create: vi.fn() },
 packageReconciliationJob: { create: vi.fn() },
    student: { findUnique: vi.fn() },
    drive: { findUnique: vi.fn() },
    studentAcademic: { updateMany: vi.fn() },
    driveApplication: { findUnique: vi.fn(), updateMany: vi.fn() },
    recruitmentStage: { findUnique: vi.fn() },
    recruitmentPipelineVersion: { findFirst: vi.fn() },
    applicationStageEvent: { create: vi.fn(async () => ({ id: "event-1" })) },
    studentPlacement: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  AuthorizationError: class AuthorizationError extends Error {},
}));

vi.mock("@/lib/audit", () => ({
  createAuditLog: vi.fn(),
  createAuditLogInTransaction: vi.fn(),
  AuditAction: { CREATE: "CREATE", TRANSITION: "TRANSITION" },
  AuditEntityType: { DRIVE_APPLICATION: "DriveApplication", STUDENT_PLACEMENT: "StudentPlacement" },
}));

vi.mock("@/lib/notifications", () => ({
  deliverNotification: vi.fn(async () => ({ delivered: 1 })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/drives/domain/resolve-department-drive", () => ({
  resolveDepartmentDriveWithRules: vi.fn(() => ({ eligibilityRules: [], eligibleDepartmentLinks: [{ departmentId: "dept-cse" }] })),
}));
vi.mock("@/features/drives/queries/drive-eligibility", () => ({
  evaluateStudentForDrive: vi.fn(() => ({ eligible: true, assurance: "CONFIRMED" })),
}));

import { prisma } from "@/lib/prisma";
import { AuthorizationError } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { deliverNotification } from "@/lib/notifications";
import { moveApplication } from "../domain/move-application";
import { evaluateStudentForDrive } from "@/features/drives/queries/drive-eligibility";

const CSE = "dept-cse";
const actor = { user: { id: "u-cse" }, department: { id: CSE } };

const application = (extra: object = {}) => ({
  id: "app-1",
  transitionVersion: 0,
  stage: "APPLIED",
  status: "IN_PROGRESS",
  currentStage: { id: "st-app", name: "Application", pipelineVersionId: "v1", stageType: "APPLICATION" },
  student: { id: "s1", departmentId: CSE, userId: "user-s1" },
  drive: {
    id: "drive-1",
    companyName: "Acme",
    roleName: "SE",
    packageOffered: "12",
    packageDisplay: "12 LPA",
    departmentId: null,
    isCentralDrive: true,
    lifecycleStatus: "PUBLISHED",
    eligibleDepartmentLinks: [{ departmentId: CSE }],
    departmentConfigs: [{ id: "config-cse", roleName: null, status: "PUBLISHED" }],
  },
  ...extra,
});

const target = {
  id: "st-code",
  name: "Coding",
  stageType: "CODING",
  isEnabled: true,
  pipelineVersionId: "v1",
  pipelineVersion: { driveDepartmentConfigId: "config-cse", version: 1 },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.packageConfirmation.findFirst).mockResolvedValue(null);
  vi.mocked(prisma.driveApplication.findUnique).mockResolvedValue(application() as never);
  vi.mocked(prisma.driveApplication.updateMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue(target as never);
  vi.mocked(prisma.recruitmentPipelineVersion.findFirst).mockResolvedValue({ id: "v1" } as never);
  vi.mocked(prisma.student.findUnique).mockResolvedValue({ academic: {
    id: "academic-s1", version: 2, verifiedVersion: null, verificationStatus: "SELF_REPORTED",
  } } as never);
  vi.mocked(prisma.drive.findUnique).mockResolvedValue({ departmentConfigs: [{ id: "config-cse" }] } as never);
  vi.mocked(prisma.studentAcademic.updateMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(evaluateStudentForDrive).mockReturnValue({ eligible: true, assurance: "CONFIRMED" } as never);
});

const move = { applicationId: "app-1", expectedVersion: 0, stageId: "st-code", status: "IN_PROGRESS" as const };

describe("moveApplication", () => {
  it("lets only one of two admins commit the same observed version", async () => {
    let storedVersion = 0;
    vi.mocked(prisma.driveApplication.updateMany).mockImplementation((async ({ where }: { where: { transitionVersion: number } }) => {
      if (where.transitionVersion !== storedVersion) return { count: 0 } as never;
      storedVersion += 1;
      return { count: 1 } as never;
    }) as never);
    (prisma.$transaction as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      (fn: (tx: unknown) => unknown) => fn(prisma)
    );
    const [first, second] = await Promise.all([
      moveApplication(actor, move),
      moveApplication({ user: { id: "u-other" }, department: actor.department }, move),
    ]);
    expect([first.success, second.success].sort()).toEqual([false, true]);
    expect(prisma.applicationStageEvent.create).toHaveBeenCalledTimes(1);
    expect(storedVersion).toBe(1);
  });

  it("blocks final selection for a provisional academic record", async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({ ...target, stageType: "OFFER" } as never);
    const result = await moveApplication(actor, { ...move, status: "SELECTED" }, { dryRun: true });
    expect(result).toMatchObject({ success: false });
    expect(prisma.driveApplication.updateMany).not.toHaveBeenCalled();
  });

  it("rechecks rules and locks the verified academic version before selection", async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({ ...target, stageType: "OFFER" } as never);
    vi.mocked(prisma.student.findUnique).mockResolvedValue({ academic: {
      id: "academic-s1", version: 2, verifiedVersion: 2, verificationStatus: "VERIFIED", dataSource: "ADMIN_ATTESTATION",
    } } as never);
    (prisma.$transaction as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      (fn: (tx: unknown) => unknown) => fn(prisma)
    );
    vi.mocked(prisma.studentPlacement.create).mockResolvedValue({ id: "placement-1" } as never);
    expect((await moveApplication(actor, { ...move, status: "SELECTED" })).success).toBe(true);
    expect(evaluateStudentForDrive).toHaveBeenCalled();
    expect(prisma.studentAcademic.updateMany).toHaveBeenCalledWith({
      where: { id: "academic-s1", version: 2, verifiedVersion: 2, verificationStatus: "VERIFIED", dataSource: "ADMIN_ATTESTATION" },
      data: { version: 2 },
    });
    expect(prisma.studentPlacement.create).toHaveBeenCalledTimes(1);
  });

  it('copies the current confirmed annual amount into a selected offer and its immutable evidence', async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({ ...target, stageType: 'OFFER' } as never);
    vi.mocked(prisma.student.findUnique).mockResolvedValue({ academic: {
      id: 'academic-s1', version: 2, verifiedVersion: 2, verificationStatus: 'VERIFIED', dataSource: 'ADMIN_ATTESTATION',
    } } as never);
    vi.mocked(prisma.drive.findUnique).mockResolvedValue({ ...application().drive,
      packageOffered: '80', packageDisplay: 'Confirmed conversion required',
    } as never);
    vi.mocked(prisma.packageConfirmation.findFirst).mockResolvedValue({ id: 'proof', amount: '8.00' } as never);
    vi.mocked(prisma.studentPlacement.create).mockResolvedValue({ id: 'placement', packageOffered: '8.00',
      packageDisplay: 'Confirmed conversion required' } as never);
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
    expect((await moveApplication(actor, { ...move, status: 'SELECTED' })).success).toBe(true);
    expect(prisma.studentPlacement.create).toHaveBeenCalledWith({ data: expect.objectContaining({ packageOffered: '8.00' }) });
    expect(prisma.packageConfirmation.findFirst).toHaveBeenCalledWith({ where: {
      driveId: 'drive-1', sourceAmount: '80', sourceDisplay: 'Confirmed conversion required',
    }, orderBy: { sequence: 'desc' } });
    expect(prisma.packageConfirmation.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      placementId: 'placement', amount: '8.00', sourceAmount: '8.00',
    }) });
  });

  it("grandfathers the package gate for an admitted submission, and only for one", async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({ ...target, stageType: "OFFER" } as never);
    vi.mocked(prisma.student.findUnique).mockResolvedValue({ academic: {
      id: "academic-s1", version: 2, verifiedVersion: 2, verificationStatus: "VERIFIED", dataSource: "ADMIN_ATTESTATION",
    } } as never);
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
    vi.mocked(prisma.studentPlacement.create).mockResolvedValue({ id: "placement-2" } as never);
    const admitted = { origin: "SUBMISSION", payload: JSON.stringify({ origin: "SUBMISSION", eligibility: { eligible: true } }) };
    vi.mocked(prisma.driveApplication.findUnique).mockResolvedValue(application({ snapshot: admitted }) as never);
    expect((await moveApplication(actor, { ...move, status: "SELECTED" })).success).toBe(true);
    expect(vi.mocked(evaluateStudentForDrive).mock.calls.at(-1)?.[2]).toEqual({ admittedApplication: true });

    // No admission evidence: the current package gate decides, never a bypass.
    vi.mocked(prisma.driveApplication.findUnique).mockResolvedValue(application({ snapshot: null }) as never);
    await moveApplication(actor, { ...move, status: "SELECTED" }, { dryRun: true });
    expect(vi.mocked(evaluateStudentForDrive).mock.calls.at(-1)?.[2]).toEqual({ admittedApplication: false });
  });

  it("blocks selection when current rules fail even for a verified record", async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({ ...target, stageType: "OFFER" } as never);
    vi.mocked(prisma.student.findUnique).mockResolvedValue({ academic: {
      id: "academic-s1", version: 2, verifiedVersion: 2, verificationStatus: "VERIFIED", dataSource: "ADMIN_ATTESTATION",
    } } as never);
    vi.mocked(evaluateStudentForDrive).mockReturnValue({ eligible: false, assurance: "NOT_ELIGIBLE" } as never);
    expect((await moveApplication(actor, { ...move, status: "SELECTED" })).success).toBe(false);
    expect(prisma.studentPlacement.create).not.toHaveBeenCalled();
  });
  it("a real move writes the application, its history, the audit row and tells the student", async () => {
    (prisma.$transaction as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      (fn: (tx: unknown) => unknown) => fn(prisma)
    );

    const result = await moveApplication(actor, move);

    expect(result).toEqual({ success: true });
    expect(prisma.driveApplication.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.applicationStageEvent.create).toHaveBeenCalledTimes(1);
    expect(createAuditLog).toHaveBeenCalledTimes(1);
    // Written in the same transaction as the move, keyed by the history row.
    expect(deliverNotification).toHaveBeenCalledTimes(1);
    expect(vi.mocked(deliverNotification).mock.calls[0][1]).toMatchObject({
      event: "APPLICATION_SHORTLISTED",
      role: "STUDENT",
      dedupeKey: "stage-event:event-1",
    });
  });

  it("a dry run reaches the same verdict but writes and notifies nothing", async () => {
    const result = await moveApplication(actor, move, { dryRun: true });

    expect(result).toEqual({ success: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.driveApplication.updateMany).not.toHaveBeenCalled();
    expect(prisma.applicationStageEvent.create).not.toHaveBeenCalled();
    expect(createAuditLog).not.toHaveBeenCalled();
    expect(deliverNotification).not.toHaveBeenCalled();
  });

  it("a dry run refuses what a real move would refuse", async () => {
    vi.mocked(prisma.driveApplication.findUnique).mockResolvedValue(
      application({ status: "SELECTED" }) as never
    );

    const dry = await moveApplication(actor, move, { dryRun: true });
    const real = await moveApplication(actor, move);

    expect(dry.success).toBe(false);
    expect(real).toEqual(dry);
    expect(prisma.driveApplication.updateMany).not.toHaveBeenCalled();
  });

  it("refuses an applicant of another department, in a dry run as in a real move", async () => {
    vi.mocked(prisma.driveApplication.findUnique).mockResolvedValue(
      application({ student: { id: "s2", departmentId: "dept-it", userId: null } }) as never
    );

    await expect(moveApplication(actor, move, { dryRun: true })).rejects.toBeInstanceOf(AuthorizationError);
    await expect(moveApplication(actor, move)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("refuses a stage of another department's pipeline", async () => {
    vi.mocked(prisma.recruitmentStage.findUnique).mockResolvedValue({
      ...target,
      pipelineVersion: { driveDepartmentConfigId: "config-it", version: 1 },
    } as never);

    const result = await moveApplication(actor, move, { dryRun: true });

    expect(result).toMatchObject({ success: false });
  });
});
