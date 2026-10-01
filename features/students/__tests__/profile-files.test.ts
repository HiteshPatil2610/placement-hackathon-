import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * SEC-003 at the save actions, called directly: a student can attach only
 * their OWN uploaded file to their profile, and a replaced file is deleted
 * only after the new reference is saved — never before, and not at all when
 * the save fails.
 */

vi.mock("@/lib/auth", () => ({ requireStudent: vi.fn() }));
vi.mock("@/lib/audit", () => ({
  createAuditLogInTransaction: vi.fn(async () => undefined),
  AuditAction: { UPDATE: "UPDATE" },
  AuditEntityType: { STUDENT_ACADEMIC: "StudentAcademic" },
}));
vi.mock("../domain/after-profile-save", () => ({ afterStudentProfileSave: vi.fn(async () => undefined) }));

vi.mock("@/lib/prisma", () => {
  const prisma = {
    student: { update: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn() },
    studentAcademic: { upsert: vi.fn(), findFirst: vi.fn() },
    semesterMark: { deleteMany: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() },
    studentExperience: { findFirst: vi.fn() },
    announcement: { findFirst: vi.fn() },
    stagePromotion: { findFirst: vi.fn() },
    storedFile: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation(async (arg: unknown) =>
    typeof arg === "function" ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[])
  );
  return { prisma };
});

vi.mock("@/lib/files/storage", () => ({
  deletePrivateObject: vi.fn(async () => undefined),
  deleteOwnPublicObject: vi.fn(async () => true),
  isOwnPublicBlobUrl: (url: string) => url.startsWith("https://store1.public.blob.vercel-storage.com/"),
  putPrivateObject: vi.fn(),
  randomObjectId: () => "0".repeat(32),
}));

import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteOwnPublicObject, deletePrivateObject } from "@/lib/files/storage";
import { updateProfilePhoto } from "../actions/profile-photo";
import { updateAcademicInfo } from "../actions/profile-academic";
import { allowedCurrentSemesters } from "../domain/academic-standing";

const OLD = "/api/files/clold000000000000000000001";
const MINE = "/api/files/clmine00000000000000000001";
const THEIRS = "/api/files/cltheirs000000000000000001";

function storedFiles(rows: Record<string, { kind: string; studentId: string; deletedAt?: Date | null }>) {
  vi.mocked(prisma.storedFile.findMany).mockImplementation((async ({ where }: { where: { id: { in: string[] } } }) =>
    where.id.in.filter((id) => rows[id]).map((id) => ({ id, deletedAt: null, attachedAt: null, createdAt: new Date(), ...rows[id] }))) as never);
  vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/old.jpg" } as never);
  vi.mocked(prisma.storedFile.updateMany).mockResolvedValue({ count: 1 } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireStudent).mockResolvedValue({
    user: { id: "user-a" },
    student: { id: "student-a", profilePhotoUrl: OLD },
  } as never);
  vi.mocked(prisma.student.update).mockResolvedValue({} as never);
});

describe("updateProfilePhoto", () => {
  it("saves this student's own new photo, then deletes the one it replaced", async () => {
    storedFiles({ clmine00000000000000000001: { kind: "PROFILE_PHOTO", studentId: "student-a" } });

    expect(await updateProfilePhoto({ photoUrl: MINE })).toEqual({ success: true });

    expect(vi.mocked(prisma.student.update).mock.calls[0]![0].data).toEqual({ profilePhotoUrl: MINE });
    // The old photo is released after the update, never before.
    const saveOrder = vi.mocked(prisma.student.update).mock.invocationCallOrder[0]!;
    const deleteOrder = vi.mocked(deletePrivateObject).mock.invocationCallOrder[0]!;
    expect(saveOrder).toBeLessThan(deleteOrder);
    expect(vi.mocked(prisma.storedFile.findUnique).mock.calls[0]![0].where.id).toBe("clold000000000000000000001");
  });

  it("IDOR: refuses another student's photo — nothing saved, nothing deleted", async () => {
    storedFiles({ cltheirs000000000000000001: { kind: "PROFILE_PHOTO", studentId: "student-b" } });

    const result = await updateProfilePhoto({ photoUrl: THEIRS });

    expect(result.success).toBe(false);
    expect(prisma.student.update).not.toHaveBeenCalled();
    expect(deletePrivateObject).not.toHaveBeenCalled();
  });

  it("refuses a document uploaded as something else (a marksheet as a photo)", async () => {
    storedFiles({ clmine00000000000000000001: { kind: "TENTH_MARKSHEET", studentId: "student-a" } });
    expect((await updateProfilePhoto({ photoUrl: MINE })).success).toBe(false);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it("refuses an outside or public-storage URL", async () => {
    for (const photoUrl of ["https://evil.example/me.jpg", "https://store1.public.blob.vercel-storage.com/profile-photos/b.jpg"]) {
      expect((await updateProfilePhoto({ photoUrl })).success, photoUrl).toBe(false);
    }
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it("a failed save deletes nothing — the old photo is still the one on record", async () => {
    storedFiles({ clmine00000000000000000001: { kind: "PROFILE_PHOTO", studentId: "student-a" } });
    vi.mocked(prisma.student.update).mockRejectedValue(new Error("db down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await updateProfilePhoto({ photoUrl: MINE });

    error.mockRestore();
    expect(result.success).toBe(false);
    expect(deletePrivateObject).not.toHaveBeenCalled();
    expect(prisma.storedFile.updateMany).toHaveBeenCalled(); // attempted inside the rolled-back save
  });

  it("replacing a LEGACY public photo deletes the public object, so its old link stops working", async () => {
    const legacy = "https://store1.public.blob.vercel-storage.com/profile-photos/student-a-1.jpg";
    vi.mocked(requireStudent).mockResolvedValue({ user: { id: "user-a" }, student: { id: "student-a", profilePhotoUrl: legacy } } as never);
    storedFiles({ clmine00000000000000000001: { kind: "PROFILE_PHOTO", studentId: "student-a" } });

    expect((await updateProfilePhoto({ photoUrl: MINE })).success).toBe(true);
    expect(deleteOwnPublicObject).toHaveBeenCalledWith(legacy);
  });
});

describe("updateAcademicInfo — marksheets", () => {
  const input = {
    tenthPercentage: 90,
    tenthBoard: "CBSE",
    tenthYear: 2019,
    twelfthPercentage: 88,
    twelfthBoard: "CBSE",
    twelfthYear: 2021,
    currentCGPA: 8,
    currentSemester: 7,
    activeBacklogs: 0,
    pastBacklogCount: 0,
  };

  const passout = new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  // A semester this batch is in right now, from the same rule the action uses.
  const semester = allowedCurrentSemesters("REGULAR", passout).at(-1)!;

  beforeEach(() => {
    vi.mocked(prisma.student.findUniqueOrThrow).mockResolvedValue({
      entryType: "REGULAR",
      expectedPassoutYear: passout,
      academic: { tenthMarksheetUrl: OLD, twelfthMarksheetUrl: null, diplomaMarksheetUrl: null },
    } as never);
  });

  it("IDOR: refuses another student's marksheet — nothing written", async () => {
    storedFiles({ cltheirs000000000000000001: { kind: "TENTH_MARKSHEET", studentId: "student-b" } });

    const result = await updateAcademicInfo({ ...input, currentSemester: semester, tenthMarksheetUrl: THEIRS } as never);

    expect(result.success).toBe(false);
    expect(prisma.studentAcademic.upsert).not.toHaveBeenCalled();
    expect(deletePrivateObject).not.toHaveBeenCalled();
  });

  it("clearing a marksheet deletes its file after the save", async () => {
    storedFiles({});
    const result = await updateAcademicInfo({ ...input, currentSemester: semester, tenthMarksheetUrl: null } as never);

    expect(result).toEqual({ success: true });
    expect(vi.mocked(prisma.studentAcademic.upsert).mock.calls[0]![0].update).toMatchObject({ tenthMarksheetUrl: null });
    expect(vi.mocked(prisma.storedFile.findUnique).mock.calls[0]![0].where.id).toBe("clold000000000000000000001");
  });

  it("invalidates verification when a student changes CGPA or backlogs and ignores forged trust fields", async () => {
    storedFiles({});
    vi.mocked(prisma.student.findUniqueOrThrow).mockResolvedValue({
      entryType: "REGULAR",
      expectedPassoutYear: passout,
      academic: {
        tenthMarksheetUrl: null, twelfthMarksheetUrl: null, diplomaMarksheetUrl: null,
        currentCGPA: 6.5, activeBacklogs: 0, pastBacklogCount: 0,
        tenthPercentage: 90, twelfthPercentage: 88, diplomaPercentage: null,
        currentSemester: semester, version: 2, verificationStatus: "VERIFIED",
      },
    } as never);
    const result = await updateAcademicInfo({
      ...input, currentSemester: semester, currentCGPA: 9.9, activeBacklogs: 3,
      verificationStatus: "VERIFIED", verifiedById: "attacker", dataSource: "ADMIN_ATTESTATION",
    } as never);
    expect(result).toEqual({ success: true });
    expect(vi.mocked(prisma.studentAcademic.upsert).mock.calls[0]![0].update).toMatchObject({
      currentCGPA: 9.9, activeBacklogs: 3, version: { increment: 1 },
      verificationStatus: "SELF_REPORTED", dataSource: "STUDENT_SELF_REPORT",
      verifiedVersion: null, verifiedById: null, verifiedAt: null,
    });
    expect(prisma.semesterMark.updateMany).toHaveBeenCalledWith({
      where: { studentId: "student-a" }, data: { isVerified: false },
    });
  });
});
