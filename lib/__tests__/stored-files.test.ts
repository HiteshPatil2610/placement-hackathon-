import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * SEC-003 / SEC-007 — storing, binding, replacing and sweeping private files.
 * The database and Vercel Blob are mocked; the database integration test and
 * the live Blob test cover the real services.
 */

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    student: { findFirst: vi.fn() },
    studentAcademic: { findFirst: vi.fn() },
    semesterMark: { findFirst: vi.fn() },
    studentExperience: { findFirst: vi.fn() },
    announcement: { findFirst: vi.fn() },
    stagePromotion: { findFirst: vi.fn() },
    storedFile: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/files/storage", () => ({
  putPrivateObject: vi.fn(async () => undefined),
  deletePrivateObject: vi.fn(async () => undefined),
  deleteOwnPublicObject: vi.fn(async () => true),
  isOwnPublicBlobUrl: (url: string) => url.startsWith("https://store1.public.blob.vercel-storage.com/"),
  randomObjectId: () => "0123456789abcdef0123456789abcdef",
}));

import { prisma } from "@/lib/prisma";
import { deleteOwnPublicObject, deletePrivateObject, putPrivateObject } from "@/lib/files/storage";
import {
  FileRejectedError,
  fileRef,
  parseFileRef,
  releaseFile,
  releaseReplaced,
  resolveStudentFileFields,
  storePrivateUpload,
  sweepExpiredFiles,
} from "@/lib/files/stored-files";

const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF");
const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0]);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.$transaction).mockImplementation((async (fn: (tx: unknown) => unknown) => fn(prisma)) as never);
  vi.mocked(prisma.storedFile.updateMany).mockResolvedValue({ count: 1 });
  vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
  vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/test.pdf", deletedAt: null, attachedAt: null } as never);

  vi.mocked(putPrivateObject).mockResolvedValue(undefined);
  vi.mocked(deletePrivateObject).mockResolvedValue(undefined);
  vi.mocked(prisma.storedFile.create).mockImplementation((async ({ data }: { data: Record<string, unknown> }) => ({
    id: "clfile0000000000000000001",
    ...data,
  })) as never);
});

describe("file references", () => {
  it("round-trip, and nothing else parses as one", () => {
    expect(parseFileRef(fileRef("clfile0000000000000000001"))).toBe("clfile0000000000000000001");
    for (const value of [
      "https://store1.public.blob.vercel-storage.com/x.pdf",
      "/api/files/../../etc",
      "/api/files/ABC",
      "/api/files/clfile0000000000000000001?x=1",
      "javascript:alert(1)",
      null,
      42,
    ]) {
      expect(parseFileRef(value), String(value)).toBeNull();
    }
  });
});

describe("storePrivateUpload", () => {
  it("stores privately under a random key with the DETECTED extension and type", async () => {
    await storePrivateUpload({
      kind: "TENTH_MARKSHEET",
      bytes: PNG,
      originalName: "../../marksheet.pdf.exe",
      uploadedById: "user-a",
      studentId: "student-a",
    });

    const [pathname, , contentType] = vi.mocked(putPrivateObject).mock.calls[0]!;
    // Not the claimed ".exe"/".pdf", not a student id, not the file name.
    expect(pathname).toBe("private/0123456789abcdef0123456789abcdef.png");
    expect(pathname).not.toContain("student-a");
    expect(contentType).toBe("image/png");

    const data = vi.mocked(prisma.storedFile.create).mock.calls[0]![0].data;
    expect(data).toMatchObject({
      kind: "TENTH_MARKSHEET",
      contentType: "image/png",
      size: PNG.length,
      originalName: "marksheet.pdf.exe",
      uploadedById: "user-a",
      studentId: "student-a",
    });
    expect(data.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses spoofed content before anything is stored", async () => {
    await expect(
      storePrivateUpload({ kind: "GRADE_CARD", bytes: HTML, originalName: "card.pdf", uploadedById: "u", studentId: "s" })
    ).rejects.toBeInstanceOf(FileRejectedError);
    expect(putPrivateObject).not.toHaveBeenCalled();
    expect(prisma.storedFile.create).not.toHaveBeenCalled();
  });

  it("a failed upload leaves a revoked cleanup record", async () => {
    vi.mocked(putPrivateObject).mockRejectedValue(new Error("storage down"));
    await expect(
      storePrivateUpload({ kind: "GRADE_CARD", bytes: PDF, originalName: "c.pdf", uploadedById: "u", studentId: "s" })
    ).rejects.toThrow("storage down");
    expect(prisma.storedFile.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { deletedAt: expect.any(Date) } }));
  });

  it("a failed record write removes the blob it just stored — nothing untracked is left", async () => {
    vi.mocked(prisma.storedFile.create).mockRejectedValue(new Error("db down"));
    await expect(
      storePrivateUpload({ kind: "GRADE_CARD", bytes: PDF, originalName: "c.pdf", uploadedById: "u", studentId: "s" })
    ).rejects.toThrow("db down");
    expect(putPrivateObject).not.toHaveBeenCalled();
  });
});

describe("resolveStudentFileFields — no file IDOR through a profile save", () => {
  const MINE = "/api/files/clmine00000000000000000001";
  const row = (overrides: Record<string, unknown> = {}) => ({
    id: "clmine00000000000000000001",
    kind: "TENTH_MARKSHEET",
    studentId: "student-a",
    deletedAt: null,
    attachedAt: null,
    createdAt: new Date(),
    ...overrides,
  });

  it("accepts this student's own live file of the right kind", async () => {
    vi.mocked(prisma.storedFile.findMany).mockResolvedValue([row()] as never);
    const result = await resolveStudentFileFields({
      studentId: "student-a",
      fields: [{ submitted: MINE, current: null, kind: "TENTH_MARKSHEET" }],
    });
    expect(result).toEqual({ values: [MINE], attachIds: ["clmine00000000000000000001"] });
  });

  it.each([
    ["another student's file", { studentId: "student-b" }],
    ["a file uploaded for another slot", { kind: "GRADE_CARD" }],
    ["a deleted (replaced) file", { deletedAt: new Date() }],
  ])("refuses %s", async (_label, overrides) => {
    vi.mocked(prisma.storedFile.findMany).mockResolvedValue([row(overrides)] as never);
    await expect(
      resolveStudentFileFields({
        studentId: "student-a",
        fields: [{ submitted: MINE, current: null, kind: "TENTH_MARKSHEET" }],
      })
    ).rejects.toBeInstanceOf(FileRejectedError);
  });

  it("refuses a guessed id that does not exist", async () => {
    vi.mocked(prisma.storedFile.findMany).mockResolvedValue([]);
    await expect(
      resolveStudentFileFields({
        studentId: "student-a",
        fields: [{ submitted: "/api/files/clguess0000000000000000001", current: null, kind: "TENTH_MARKSHEET" }],
      })
    ).rejects.toBeInstanceOf(FileRejectedError);
  });

  it("refuses a NEW storage or outside URL; keeps an unchanged legacy one; clears to null", async () => {
    const legacy = "https://store1.public.blob.vercel-storage.com/student-documents/s/tenth.pdf";
    await expect(
      resolveStudentFileFields({
        studentId: "student-a",
        fields: [{ submitted: "https://store1.public.blob.vercel-storage.com/student-documents/b/x.pdf", current: null, kind: "TENTH_MARKSHEET" }],
      })
    ).rejects.toBeInstanceOf(FileRejectedError);

    const kept = await resolveStudentFileFields({
      studentId: "student-a",
      fields: [
        { submitted: legacy, current: legacy, kind: "TENTH_MARKSHEET" },
        { submitted: null, current: MINE, kind: "GRADE_CARD" },
      ],
    });
    expect(kept).toEqual({ values: [legacy, null], attachIds: [] });
    expect(prisma.storedFile.findMany).not.toHaveBeenCalled();
  });
});

describe("replacement and deletion", () => {
  it("releaseFile marks the record first (compare-and-set), then deletes the blob; a second release does nothing", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/aa.pdf" } as never);
    vi.mocked(prisma.storedFile.updateMany).mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

    expect(await releaseFile("f1")).toBe(true);
    expect(vi.mocked(prisma.storedFile.updateMany).mock.calls[0]![0]).toMatchObject({ where: { id: "f1", deletedAt: null } });
    expect(deletePrivateObject).toHaveBeenCalledWith("private/aa.pdf");
    const markOrder = vi.mocked(prisma.storedFile.updateMany).mock.invocationCallOrder[0]!;
    const deleteOrder = vi.mocked(deletePrivateObject).mock.invocationCallOrder[0]!;
    expect(markOrder).toBeLessThan(deleteOrder);

    expect(await releaseFile("f1")).toBe(false);
    expect(deletePrivateObject).toHaveBeenCalledTimes(1);
  });

  it("a blob that refuses to delete does not undo the release (the record already refuses reads)", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/aa.pdf" } as never);
    vi.mocked(prisma.storedFile.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(deletePrivateObject).mockRejectedValue(new Error("timeout"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(await releaseFile("f1")).toBe(true);
    error.mockRestore();
  });

  it("does not revoke a file that became attached before cleanup claimed it", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/aa.pdf", deletedAt: null, attachedAt: null } as never);
    vi.mocked(prisma.storedFile.updateMany).mockResolvedValueOnce({ count: 0 });
    expect(await releaseFile("f1")).toBe(false);
    expect(vi.mocked(prisma.storedFile.updateMany).mock.calls[0]![0]).toMatchObject({
      where: { id: "f1", attachedAt: null, deletedAt: null },
    });
    expect(deletePrivateObject).not.toHaveBeenCalled();
  });

  it("releaseReplaced deletes only what the saved record stopped referencing — private files and legacy public URLs", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/old.pdf" } as never);
    vi.mocked(prisma.storedFile.updateMany).mockResolvedValue({ count: 1 });
    const legacy = "https://store1.public.blob.vercel-storage.com/profile-photos/s-1.jpg";
    const outside = "https://example.com/not-ours.pdf";

    await releaseReplaced(
      ["/api/files/clold000000000000000000001", legacy, outside, "/api/files/clkept00000000000000000001", null],
      ["/api/files/clkept00000000000000000001", "/api/files/clnew000000000000000000001"]
    );

    expect(vi.mocked(prisma.storedFile.findUnique).mock.calls.map((c) => c[0]!.where.id)).toEqual([
      "clold000000000000000000001",
    ]);
    expect(deleteOwnPublicObject).toHaveBeenCalledWith(legacy);
    expect(deleteOwnPublicObject).not.toHaveBeenCalledWith(outside);
  });

  it("keeps a shared legacy public object while another row still references it", async () => {
    const legacy = "https://store1.public.blob.vercel-storage.com/student-documents/shared.pdf";
    vi.mocked(prisma.studentAcademic.findFirst).mockResolvedValue({ id: "still-using-it" } as never);
    await releaseReplaced([legacy], []);
    expect(deleteOwnPublicObject).not.toHaveBeenCalled();
  });
});

describe("sweepExpiredFiles — abandoned uploads cannot accumulate", () => {
  it("targets unattached roster imports after an hour and other uploads after a day, oldest first, bounded", async () => {
    vi.mocked(prisma.storedFile.findMany).mockResolvedValueOnce([{ id: "old-import" }, { id: "old-photo" }] as never).mockResolvedValue([]);
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({ pathname: "private/x.xlsx" } as never);
    vi.mocked(prisma.storedFile.updateMany).mockResolvedValue({ count: 1 });
    const now = new Date("2026-09-28T12:00:00Z");

    expect(await sweepExpiredFiles(now, 25)).toBe(2);

    const query = vi.mocked(prisma.storedFile.findMany).mock.calls[0]![0]!;
    expect(query).toMatchObject({ where: { deletedAt: null, attachedAt: null }, take: 25, orderBy: { createdAt: "asc" } });
    const [imports, others] = (query.where as { OR: Array<{ createdAt: { lt: Date } }> }).OR;
    expect(imports!.createdAt.lt).toEqual(new Date("2026-09-28T11:00:00Z"));
    expect(others!.createdAt.lt).toEqual(new Date("2026-09-27T12:00:00Z"));
    expect(deletePrivateObject).toHaveBeenCalledTimes(2);
  });

  it("releases an attached file only after its business reference disappeared", async () => {
    vi.mocked(prisma.storedFile.findMany).mockResolvedValue([]);
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ id: "detached" }]);
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({
      id: "detached", pathname: "private/x.pdf", deletedAt: null, attachedAt: new Date("2026-09-20"),
    } as never);
    expect(await sweepExpiredFiles(new Date("2026-09-29"), 25)).toBe(1);
    expect(deletePrivateObject).toHaveBeenCalledWith("private/x.pdf");
  });
});
