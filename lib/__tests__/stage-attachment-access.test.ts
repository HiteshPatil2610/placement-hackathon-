import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Who may open a file attached to a stage promotion (SEC-003): the admin who
 * uploaded it, an active admin of the department whose drive it was sent on,
 * the Super Admin, and a student only if one of their own applications was
 * moved by a promotion carrying it. The real `decideFileAccess` runs; only its
 * data sources are mocked.
 */

vi.mock("@/lib/auth", () => ({ getActiveDepartmentAdmin: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    stagePromotion: { findMany: vi.fn() },
    applicationStageEvent: { findFirst: vi.fn() },
    student: { findUnique: vi.fn() },
    announcement: { findMany: vi.fn() },
  },
}));
vi.mock("@/features/announcements/queries/get-announcements", () => ({ getAnnouncement: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { getActiveDepartmentAdmin } from "@/lib/auth";
import { decideFileAccess } from "@/lib/files/file-access";

const FILE = {
  id: "clfile0000000000000000009",
  kind: "STAGE_ATTACHMENT" as const,
  studentId: null,
  uploadedById: "admin-cse",
  deletedAt: null,
  attachedAt: null,
  createdAt: new Date(),
};

const user = (id: string, role: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN") => ({ id, role }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.stagePromotion.findMany).mockResolvedValue([
    { id: "promo-1", instance: { departmentId: "dept-cse" } },
  ] as never);
});

describe("stage attachment access", () => {
  it("lets the uploader and the Super Admin read it", async () => {
    expect(await decideFileAccess(user("admin-cse", "DEPT_ADMIN"), FILE)).toMatchObject({ allowed: true });
    expect(await decideFileAccess(user("super-1", "SUPER_ADMIN"), FILE)).toMatchObject({ allowed: true });
  });

  it("lets another admin of the same department read it, not another department's", async () => {
    vi.mocked(getActiveDepartmentAdmin).mockResolvedValueOnce({ departmentId: "dept-cse" } as never);
    expect(await decideFileAccess(user("admin-cse-2", "DEPT_ADMIN"), FILE)).toMatchObject({ allowed: true });
    vi.mocked(getActiveDepartmentAdmin).mockResolvedValueOnce({ departmentId: "dept-it" } as never);
    expect(await decideFileAccess(user("admin-it", "DEPT_ADMIN"), FILE)).toMatchObject({ allowed: false });
  });

  it("lets a student read it only if it was sent to them", async () => {
    vi.mocked(prisma.applicationStageEvent.findFirst).mockResolvedValueOnce({ id: "event-1" } as never);
    expect(await decideFileAccess(user("student-promoted", "STUDENT"), FILE)).toMatchObject({
      allowed: true,
      reason: "PROMOTED_STUDENT",
    });
    const where = vi.mocked(prisma.applicationStageEvent.findFirst).mock.calls[0][0]!.where;
    expect(where).toEqual({
      promotionId: { in: ["promo-1"] },
      application: { student: { userId: "student-promoted" } },
    });

    vi.mocked(prisma.applicationStageEvent.findFirst).mockResolvedValueOnce(null);
    expect(await decideFileAccess(user("student-other", "STUDENT"), FILE)).toMatchObject({ allowed: false });
  });

  it("refuses everyone but the uploader before it has been sent", async () => {
    vi.mocked(prisma.stagePromotion.findMany).mockResolvedValue([]);
    vi.mocked(getActiveDepartmentAdmin).mockResolvedValue({ departmentId: "dept-cse" } as never);
    expect(await decideFileAccess(user("admin-cse-2", "DEPT_ADMIN"), FILE)).toMatchObject({ allowed: false });
    expect(await decideFileAccess(user("student-1", "STUDENT"), FILE)).toMatchObject({ allowed: false });
  });

  it("never serves a deleted file", async () => {
    expect(await decideFileAccess(user("admin-cse", "DEPT_ADMIN"), { ...FILE, deletedAt: new Date() })).toMatchObject({
      allowed: false,
      reason: "DELETED",
    });
  });
});
