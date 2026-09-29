import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { randomBytes } from "node:crypto";

/**
 * SEC-003 / SEC-007 against the real database (the Neon test branch). Vercel
 * Blob is simulated here; `tests/blob` covers the real store.
 *
 * - The database itself refuses predictable storage keys, disallowed types,
 *   oversized records and mis-owned files (CHECK constraints).
 * - Access decisions on real rows: a student reads only their own documents,
 *   a department admin only their own department's students', across two real
 *   departments; a revoked admin nothing.
 * - A profile save cannot bind another student's file (real rows).
 * - The sweep removes only unattached, expired uploads.
 * - A file record keeps its student and uploader (RESTRICT).
 */

vi.mock("@/lib/files/storage", () => ({
  putPrivateObject: vi.fn(async () => undefined),
  deletePrivateObject: vi.fn(async () => undefined),
  isOwnPublicBlobUrl: () => false,
  deleteOwnPublicObject: vi.fn(async () => false),
  randomObjectId: () => randomBytes(16).toString("hex"),
}));

import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import { decideFileAccess } from "@/lib/files/file-access";
import {
  FileRejectedError,
  fileRef,
  markAttached,
  resolveStudentFileFields,
  storePrivateUpload,
  sweepExpiredFiles,
} from "@/lib/files/stored-files";

const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF");

let cse: World;
let it_: World;
const fileIds: string[] = [];
const extraUsers: string[] = [];

async function userFor(world: World, role: "STUDENT" | "DEPT_ADMIN", label: string) {
  const user = await prisma.user.create({
    data: {
      clerkId: `it_${label}_${world.tag}_${randomBytes(3).toString("hex")}`,
      email: `${label}.${world.tag.toLowerCase()}.${randomBytes(3).toString("hex")}@integration.test`,
      role,
    },
  });
  extraUsers.push(user.id);
  return user;
}

let studentA: { user: { id: string; role: "STUDENT" }; studentId: string };
let studentB: { user: { id: string; role: "STUDENT" }; studentId: string };
let adminCse: { id: string; role: "DEPT_ADMIN" };
let adminIt: { id: string; role: "DEPT_ADMIN" };
let marksheetOfA: string;

beforeAll(async () => {
  cse = await createWorld();
  it_ = await createWorld();

  const a = await cse.student({ name: "File Owner" });
  const aUser = await userFor(cse, "STUDENT", "owner");
  await prisma.student.update({ where: { id: a.id }, data: { userId: aUser.id } });
  studentA = { user: { id: aUser.id, role: "STUDENT" }, studentId: a.id };

  const b = await cse.student({ name: "Other Student" });
  const bUser = await userFor(cse, "STUDENT", "other");
  await prisma.student.update({ where: { id: b.id }, data: { userId: bUser.id } });
  studentB = { user: { id: bUser.id, role: "STUDENT" }, studentId: b.id };

  const cseAdmin = await userFor(cse, "DEPT_ADMIN", "hodcse");
  await prisma.departmentAdmin.create({ data: { userId: cseAdmin.id, departmentId: cse.department.id, status: "ACTIVE" } });
  adminCse = { id: cseAdmin.id, role: "DEPT_ADMIN" };
  const itAdmin = await userFor(it_, "DEPT_ADMIN", "hodit");
  await prisma.departmentAdmin.create({ data: { userId: itAdmin.id, departmentId: it_.department.id, status: "ACTIVE" } });
  adminIt = { id: itAdmin.id, role: "DEPT_ADMIN" };

  const stored = await storePrivateUpload({
    kind: "TENTH_MARKSHEET",
    bytes: PDF,
    originalName: "../../marksheet.pdf",
    uploadedById: aUser.id,
    studentId: a.id,
  });
  fileIds.push(stored.id);
  marksheetOfA = stored.id;
  await prisma.$transaction(async (tx) => {
    await markAttached([stored.id], new Date(), tx);
    await tx.studentAcademic.update({ where: { studentId: a.id }, data: { tenthMarksheetUrl: fileRef(stored.id) } });
  });
});

afterAll(async () => {
  await prisma.storedFile.deleteMany({ where: { OR: [{ id: { in: fileIds } }, { uploadedById: { in: extraUsers } }] } });
  await prisma.auditLog.deleteMany({ where: { userId: { in: extraUsers } } });
  await prisma.departmentAdmin.deleteMany({ where: { userId: { in: extraUsers } } });
  await prisma.student.updateMany({ where: { userId: { in: extraUsers } }, data: { userId: null } });
  await cse?.cleanup();
  await it_?.cleanup();
  await prisma.user.deleteMany({ where: { id: { in: extraUsers } } });
});

const asUser = (u: { id: string; role: string }) => ({ ...u, disabledAt: null }) as never;

describe("the database's own guarantees", () => {
  const base = () => ({
    kind: "GRADE_CARD" as const,
    contentType: "application/pdf",
    size: 10,
    sha256: "a".repeat(64),
    uploadedById: studentA.user.id,
    studentId: studentA.studentId,
  });
  const refused = async (data: Record<string, unknown>, constraint: string) => {
    const error = await prisma.storedFile.create({ data: data as never }).then(
      () => null,
      (e: unknown) => String(e)
    );
    expect(error, constraint).toContain(constraint);
  };

  it("refuses a predictable or foreign storage key", async () => {
    for (const pathname of [
      `student-documents/${studentA.studentId}/tenth.pdf`,
      "private/../../etc/passwd",
      "private/notrandom.pdf",
      `private/${"a".repeat(32)}.html`,
      `private/${"a".repeat(32)}.svg`,
    ]) {
      await refused({ ...base(), pathname }, "StoredFile_pathname_random");
    }
  });

  it("refuses a type outside the allowlist, a bad size or hash", async () => {
    const pathname = () => `private/${randomBytes(16).toString("hex")}.pdf`;
    await refused({ ...base(), pathname: pathname(), contentType: "text/html" }, "StoredFile_contentType_allowed");
    await refused({ ...base(), pathname: pathname(), contentType: "image/svg+xml" }, "StoredFile_contentType_allowed");
    await refused({ ...base(), pathname: pathname(), size: 6 * 1024 * 1024 }, "StoredFile_size_positive");
    await refused({ ...base(), pathname: pathname(), size: 0 }, "StoredFile_size_positive");
    await refused({ ...base(), pathname: pathname(), sha256: "nothex" }, "StoredFile_sha256_hex");
  });

  it("a student file must name its student; an import must not", async () => {
    await refused({ ...base(), pathname: `private/${randomBytes(16).toString("hex")}.pdf`, studentId: null }, "StoredFile_student_owner");
    await refused(
      { ...base(), kind: "ROSTER_IMPORT", pathname: `private/${randomBytes(16).toString("hex")}.csv`, contentType: "text/csv" },
      "StoredFile_student_owner"
    );
  });

  it("the upload that was stored has a random key and a sanitized name", async () => {
    const row = await prisma.storedFile.findUniqueOrThrow({ where: { id: marksheetOfA } });
    expect(row.pathname).toMatch(/^private\/[0-9a-f]{32}\.pdf$/);
    expect(row.pathname).not.toContain(studentA.studentId);
    expect(row.originalName).toBe("marksheet.pdf");
  });

  it("a student with files cannot be deleted out from under them (RESTRICT)", async () => {
    const error = await prisma.student.delete({ where: { id: studentA.studentId } }).then(
      () => null,
      (e: unknown) => String(e)
    );
    expect(error).toMatch(/StoredFile_studentId_fkey|DriveApplication|Foreign key/);
    expect(await prisma.storedFile.count({ where: { id: marksheetOfA } })).toBe(1);
  });
});

describe("who may read Student A's marksheet (real rows)", () => {
  const file = async () => prisma.storedFile.findUniqueOrThrow({ where: { id: marksheetOfA } });

  it("Student A, the CSE admin — yes", async () => {
    expect(await decideFileAccess(asUser(studentA.user), await file())).toMatchObject({ allowed: true, reason: "OWNER" });
    expect(await decideFileAccess(asUser(adminCse), await file())).toMatchObject({ allowed: true, reason: "DEPARTMENT_ADMIN" });
  });

  it("Student B, the IT admin — no", async () => {
    expect((await decideFileAccess(asUser(studentB.user), await file())).allowed).toBe(false);
    expect((await decideFileAccess(asUser(adminIt), await file())).allowed).toBe(false);
  });

  it("the CSE admin after their access is revoked — no", async () => {
    // Disabled the way the app records it (a CHECK requires when, by whom, why).
    await prisma.departmentAdmin.update({
      where: { userId: adminCse.id },
      data: { status: "DISABLED", disabledAt: new Date(), disabledById: adminIt.id, disableReason: "integration test" },
    });
    try {
      expect((await decideFileAccess(asUser(adminCse), await file())).allowed).toBe(false);
    } finally {
      await prisma.departmentAdmin.update({
        where: { userId: adminCse.id },
        data: { status: "ACTIVE", disabledAt: null, disabledById: null, disableReason: null },
      });
    }
  });
});

describe("binding and sweeping (real rows)", () => {
  it("Student B cannot bind Student A's file to their own profile", async () => {
    await expect(
      resolveStudentFileFields({
        studentId: studentB.studentId,
        fields: [{ submitted: fileRef(marksheetOfA), current: null, kind: "TENTH_MARKSHEET" }],
      })
    ).rejects.toBeInstanceOf(FileRejectedError);

    const own = await resolveStudentFileFields({
      studentId: studentA.studentId,
      fields: [{ submitted: fileRef(marksheetOfA), current: null, kind: "TENTH_MARKSHEET" }],
    });
    expect(own.attachIds).toEqual([marksheetOfA]);
  });

  it("the sweep removes an abandoned import and an abandoned upload, never an attached file", async () => {
    const csv = new TextEncoder().encode("MIS,NAME\n1,A\n");
    const importFile = await storePrivateUpload({ kind: "ROSTER_IMPORT", bytes: csv, originalName: "r.csv", uploadedById: adminCse.id, studentId: null });
    const orphan = await storePrivateUpload({ kind: "GRADE_CARD", bytes: PDF, originalName: "c.pdf", uploadedById: studentA.user.id, studentId: studentA.studentId });
    fileIds.push(importFile.id, orphan.id);

    // Two hours on: the import is past its hour; the upload is not past its day.
    const later = new Date(Date.now() + 2 * 60 * 60 * 1000);
    await sweepExpiredFiles(later, 500);
    const afterTwoHours = await prisma.storedFile.findMany({
      where: { id: { in: [importFile.id, orphan.id, marksheetOfA] } },
      select: { id: true, deletedAt: true },
    });
    const deleted = (id: string) => afterTwoHours.find((row) => row.id === id)!.deletedAt !== null;
    expect(deleted(importFile.id)).toBe(true);
    expect(deleted(orphan.id)).toBe(false);
    expect(deleted(marksheetOfA)).toBe(false);

    // Two days on: the unattached upload goes too; the attached marksheet stays.
    await sweepExpiredFiles(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), 500);
    const final = await prisma.storedFile.findMany({ where: { id: { in: [orphan.id, marksheetOfA] } }, select: { id: true, deletedAt: true } });
    expect(final.find((row) => row.id === orphan.id)!.deletedAt).not.toBeNull();
    expect(final.find((row) => row.id === marksheetOfA)!.deletedAt).toBeNull();
  });
});
