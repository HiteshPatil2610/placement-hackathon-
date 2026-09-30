import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireDepartmentAdmin: vi.fn() }));
vi.mock("@/lib/audit", () => ({
  createAuditLogInTransaction: vi.fn(async () => undefined),
  AuditAction: { VERIFY: "VERIFY", REJECT: "REJECT" },
  AuditEntityType: { STUDENT_ACADEMIC: "StudentAcademic" },
}));
vi.mock("@/lib/prisma", () => {
  const prisma = {
    studentAcademic: { findFirst: vi.fn(), updateMany: vi.fn() },
    semesterMark: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => unknown) => fn(prisma));
  return { prisma };
});

import { requireDepartmentAdmin } from "@/lib/auth";
import { createAuditLogInTransaction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { reviewAcademicRecord } from "../actions/verify-academic-record";

const studentId = "clx1234567890123456789012";
const record = {
  id: "a1", studentId, version: 4, verificationStatus: "SELF_REPORTED",
  dataSource: "STUDENT_SELF_REPORT", verifiedVersion: null,
  currentCGPA: 9.9, activeBacklogs: 0, pastBacklogCount: 0,
  tenthPercentage: 90, twelfthPercentage: 85, diplomaPercentage: null, currentSemester: 7,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireDepartmentAdmin).mockResolvedValue({
    user: { id: "admin-a" }, department: { id: "dept-a" },
  } as never);
  vi.mocked(prisma.studentAcademic.findFirst).mockResolvedValue(record as never);
  vi.mocked(prisma.studentAcademic.updateMany).mockResolvedValue({ count: 1 } as never);
});

describe("department academic attestation", () => {
  it("verifies the current version and audits the actor, source and values", async () => {
    expect(await reviewAcademicRecord({ studentId, expectedVersion: 4, decision: "VERIFY" }))
      .toEqual({ success: true, status: "VERIFIED" });
    expect(prisma.studentAcademic.findFirst).toHaveBeenCalledWith({
      where: { studentId, student: { departmentId: "dept-a" } },
    });
    expect(prisma.studentAcademic.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "a1", version: 4, verificationStatus: "SELF_REPORTED" },
      data: expect.objectContaining({
        verificationStatus: "VERIFIED", verifiedVersion: 4,
        verifiedAcademicValues: expect.objectContaining({ currentCGPA: 9.9 }),
        verifiedById: "admin-a", dataSource: "ADMIN_ATTESTATION",
      }),
    }));
    expect(createAuditLogInTransaction).toHaveBeenCalledWith(
      prisma, expect.objectContaining({ metadata: expect.objectContaining({
        verificationAction: "VERIFY", oldStatus: "SELF_REPORTED", newStatus: "VERIFIED",
        old: expect.objectContaining({ currentCGPA: 9.9 }),
      }) }), "admin-a"
    );
  });

  it("does not let an admin review another department or a stale version", async () => {
    vi.mocked(prisma.studentAcademic.findFirst).mockResolvedValueOnce(null);
    expect((await reviewAcademicRecord({ studentId, expectedVersion: 4, decision: "VERIFY" })).success).toBe(false);
    expect(prisma.studentAcademic.updateMany).not.toHaveBeenCalled();
    expect(await reviewAcademicRecord({ studentId, expectedVersion: 3, decision: "VERIFY" }))
      .toMatchObject({ success: false, code: "CONFLICT" });
    expect(prisma.studentAcademic.updateMany).not.toHaveBeenCalled();
  });

  it("will not attest malformed stored scores", async () => {
    vi.mocked(prisma.studentAcademic.findFirst).mockResolvedValue({ ...record, currentCGPA: 12 } as never);
    expect(await reviewAcademicRecord({ studentId, expectedVersion: 4, decision: "VERIFY" }))
      .toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(prisma.studentAcademic.updateMany).not.toHaveBeenCalled();
  });

  it("rejects client-selected trust values and records a rejected decision", async () => {
    expect(await reviewAcademicRecord({ studentId, expectedVersion: 4, decision: "VERIFY", verifiedById: "attacker" }))
      .toEqual({ success: true, status: "VERIFIED" });
    expect(vi.mocked(prisma.studentAcademic.updateMany).mock.calls[0]![0].data).toMatchObject({ verifiedById: "admin-a" });
    expect(await reviewAcademicRecord({ studentId, expectedVersion: 4, decision: "REJECT" }))
      .toEqual({ success: true, status: "REJECTED" });
    expect(vi.mocked(prisma.studentAcademic.updateMany).mock.calls[1]![0].data).toMatchObject({
      verificationStatus: "REJECTED", verifiedById: null,
    });
  });
});
