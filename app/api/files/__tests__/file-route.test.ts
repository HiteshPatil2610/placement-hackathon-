import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * GET /api/files/<id> — SEC-003, called directly as an attacker would.
 *
 * Authorization is decided per request from the session and the database
 * (the real decideFileAccess runs here; only its data sources are mocked).
 * Student A cannot read Student B's document; a department admin reads only
 * their own department's students; a signed-out caller, a deactivated
 * account, a guessed id and the old link of a replaced file all get nothing;
 * a roster import is never served. Allowed reads stream with safe headers.
 */

vi.mock("@/lib/auth", () => {
  class AuthenticationError extends Error {}
  class AuthorizationError extends Error {}
  return {
    AuthenticationError,
    AuthorizationError,
    getCurrentUser: vi.fn(),
    getActiveDepartmentAdmin: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    storedFile: { findUnique: vi.fn() },
    student: { findUnique: vi.fn(), findFirst: vi.fn() },
    studentAcademic: { findFirst: vi.fn() },
    semesterMark: { findFirst: vi.fn() },
    studentExperience: { findFirst: vi.fn() },
    announcement: { findMany: vi.fn(), findFirst: vi.fn() },
    stagePromotion: { findMany: vi.fn(), findFirst: vi.fn() },
  },
}));

const createAuditLog = vi.fn(async (_entry: unknown) => undefined);
vi.mock("@/lib/audit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audit")>()),
  createAuditLogInTransaction: (_tx: unknown, entry: unknown) => createAuditLog(entry),
}));

vi.mock("@/lib/files/storage", () => ({ readPrivateObject: vi.fn() }));
vi.mock("@/features/announcements/queries/get-announcements", () => ({ getAnnouncement: vi.fn() }));

import { AuthenticationError, AuthorizationError, getActiveDepartmentAdmin, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPrivateObject } from "@/lib/files/storage";
import { getAnnouncement } from "@/features/announcements/queries/get-announcements";
import { GET } from "../[id]/route";

const FILE_ID = "clfile0000000000000000001";
const PDF = new TextEncoder().encode("%PDF-1.7 test");

const users = {
  studentA: { id: "user-a", role: "STUDENT" },
  studentB: { id: "user-b", role: "STUDENT" },
  adminCse: { id: "admin-cse", role: "DEPT_ADMIN" },
  adminIt: { id: "admin-it", role: "DEPT_ADMIN" },
  superAdmin: { id: "super-1", role: "SUPER_ADMIN" },
} as const;

const marksheetOfStudentA = {
  id: FILE_ID,
  kind: "TENTH_MARKSHEET",
  studentId: "student-a",
  uploadedById: "user-a",
  deletedAt: null,
  attachedAt: new Date(),
  createdAt: new Date(),
  pathname: "private/0123456789abcdef0123456789abcdef.pdf",
  contentType: "application/pdf",
  size: PDF.length,
  originalName: 'marksheet"; x=1.pdf',
};

function signedInAs(user: (typeof users)[keyof typeof users]) {
  vi.mocked(getCurrentUser).mockResolvedValue(user as never);
}

function fileIs(file: Record<string, unknown> | null) {
  vi.mocked(prisma.storedFile.findUnique).mockResolvedValue(file as never);
}

const request = (id = FILE_ID) =>
  GET(new Request(`https://campushire.test/api/files/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.student.findFirst).mockResolvedValue({ id: "student-a" } as never);
  vi.mocked(prisma.student.findUnique).mockResolvedValue({ userId: "user-a", departmentId: "dept-cse" } as never);
  vi.mocked(getActiveDepartmentAdmin).mockImplementation((async (userId: string) =>
    userId === "admin-cse" ? { departmentId: "dept-cse" } : userId === "admin-it" ? { departmentId: "dept-it" } : null) as never);
  vi.mocked(readPrivateObject).mockImplementation(async () => ({ stream: new Response(PDF).body!, size: PDF.length }));
  vi.mocked(prisma.announcement.findMany).mockResolvedValue([]);
  fileIs(marksheetOfStudentA);
});

describe("who may read a student's document", () => {
  it.each([
    ["the student it belongs to", users.studentA],
    ["an admin of the student's department", users.adminCse],
    ["the Super Admin", users.superAdmin],
  ])("allows %s — and streams it with safe headers", async (_label, user) => {
    signedInAs(user);

    const response = await request();

    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PDF);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    const disposition = response.headers.get("content-disposition")!;
    expect(disposition.startsWith('attachment; filename="')).toBe(true);
    expect(disposition.match(/"/g)).toHaveLength(2);
  });

  it.each([
    ["Student B (another student)", users.studentB],
    ["an admin of ANOTHER department", users.adminIt],
  ])("refuses %s — 404, nothing read, audited", async (_label, user) => {
    signedInAs(user);

    const response = await request();

    expect(response.status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "FILE_ACCESS_DENIED", entityType: "StoredFile", entityId: FILE_ID })
    );
  });

  it("refuses a department admin whose access was revoked", async () => {
    signedInAs(users.adminCse);
    vi.mocked(getActiveDepartmentAdmin).mockResolvedValue(null);

    expect((await request()).status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
  });

  it("follows the student's CURRENT department, not the one at upload", async () => {
    vi.mocked(prisma.student.findUnique).mockResolvedValue({ userId: "user-a", departmentId: "dept-it" } as never);
    signedInAs(users.adminCse);
    expect((await request()).status).toBe(404);
    signedInAs(users.adminIt);
    expect((await request()).status).toBe(200);
  });

  it("audits every allowed document read — who, which file, the outcome; never contents or URLs", async () => {
    signedInAs(users.adminCse);

    await request();

    expect(createAuditLog).toHaveBeenCalledTimes(1);
    const entry = createAuditLog.mock.calls[0]![0] as { action: string; metadata: Record<string, unknown> };
    expect(entry.action).toBe("FILE_ACCESS");
    expect(entry.metadata).toEqual({ kind: "TENTH_MARKSHEET", studentId: "student-a", reason: "DEPARTMENT_ADMIN" });
    expect(JSON.stringify(entry)).not.toMatch(/private\/|blob|https?:/);
  });
});

describe("requests that must get nothing", () => {
  it("refuses an abandoned upload after expiry even before a cleanup job runs", async () => {
    signedInAs(users.studentA);
    fileIs({ ...marksheetOfStudentA, attachedAt: null, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) });
    expect((await request()).status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
  });

  it("refuses an attached file no longer referenced by any record", async () => {
    signedInAs(users.studentA);
    vi.mocked(prisma.student.findFirst).mockResolvedValue(null);
    expect((await request()).status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
  });
  it("unauthenticated → 401, nothing looked up", async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new AuthenticationError("Sign in"));
    const response = await request();
    expect(response.status).toBe(401);
    expect(prisma.storedFile.findUnique).not.toHaveBeenCalled();
  });

  it("a deactivated or refused account → 404", async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new AuthorizationError("Deactivated"));
    expect((await request()).status).toBe(404);
    expect(prisma.storedFile.findUnique).not.toHaveBeenCalled();
  });

  it("a guessed id → 404, same as not-yours", async () => {
    signedInAs(users.studentB);
    fileIs(null);
    expect((await request("clguess0000000000000000001")).status).toBe(404);
  });

  it("a malformed id or a storage pathname → 404 before any lookup", async () => {
    signedInAs(users.superAdmin);
    for (const id of ["../../etc/passwd", "private%2F0123.pdf", "x", "A".repeat(80)]) {
      expect((await request(id)).status, id).toBe(404);
    }
    expect(prisma.storedFile.findUnique).not.toHaveBeenCalled();
  });

  it("the OLD link of a replaced (deleted) file → 404 even for its owner", async () => {
    signedInAs(users.studentA);
    fileIs({ ...marksheetOfStudentA, deletedAt: new Date() });
    expect((await request()).status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
  });

  it("a roster import is never served — not even to the admin who uploaded it", async () => {
    signedInAs(users.adminCse);
    fileIs({ ...marksheetOfStudentA, kind: "ROSTER_IMPORT", studentId: null, uploadedById: "admin-cse" });
    expect((await request()).status).toBe(404);
    expect(readPrivateObject).not.toHaveBeenCalled();
  });

  it("a record whose blob is gone → 404", async () => {
    signedInAs(users.studentA);
    vi.mocked(readPrivateObject).mockResolvedValue(null);
    expect((await request()).status).toBe(404);
  });
});

describe("announcement attachments follow the announcement's own audience", () => {
  const attachment = {
    ...marksheetOfStudentA,
    kind: "ANNOUNCEMENT_ATTACHMENT",
    studentId: null,
    uploadedById: "admin-cse",
    contentType: "image/png",
  };

  it("the uploader can read it before the announcement is saved", async () => {
    signedInAs(users.adminCse);
    fileIs({ ...attachment, attachedAt: null });
    expect((await request()).status).toBe(200);
  });

  it("a reader of the announcement can; anyone else cannot", async () => {
    fileIs(attachment);
    vi.mocked(prisma.announcement.findMany).mockResolvedValue([{ id: "ann-1" }] as never);
    vi.mocked(getAnnouncement).mockImplementation((async (user: { id: string }) =>
      user.id === "user-a" ? { id: "ann-1" } : null) as never);

    signedInAs(users.studentA);
    const allowed = await request();
    expect(allowed.status).toBe(200);
    // An image is sandboxed on top of nosniff.
    expect(allowed.headers.get("content-security-policy")).toContain("sandbox");

    signedInAs(users.studentB);
    expect((await request()).status).toBe(404);
  });

  it("an attachment on no announcement is readable only by its uploader", async () => {
    fileIs(attachment);
    signedInAs(users.superAdmin);
    expect((await request()).status).toBe(404);
  });
});
