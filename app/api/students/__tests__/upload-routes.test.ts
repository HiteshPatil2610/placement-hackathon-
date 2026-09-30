import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * The upload routes, called directly (SEC-003 / SEC-007): what the bytes
 * are decides everything — never the file name or the declared type — and
 * every private upload goes to private storage under a random key.
 */

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));

vi.mock("@/lib/security/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/security/rate-limit")>()),
  limitAuthenticated: vi.fn(),
  acquireOperationLease: vi.fn(async () => async () => undefined),
}));

vi.mock("@/lib/auth", () => {
  class AuthenticationError extends Error {}
  class AuthorizationError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "AuthorizationError";
    }
  }
  return {
    AuthenticationError,
    AuthorizationError,
    requireStudent: vi.fn(),
    requireDepartmentAdmin: vi.fn(),
    getCurrentUser: vi.fn(),
    getActiveDepartmentAdmin: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    storedFile: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "clnew000000000000000000001", ...data })),
      findUnique: vi.fn(async () => ({ pathname: "private/x" })),
      updateMany: vi.fn(async () => ({ count: 1 })),
      findMany: vi.fn(async () => []),
    },
  },
}));

vi.mock("@/lib/files/storage", () => ({
  putPrivateObject: vi.fn(async () => undefined),
  deletePrivateObject: vi.fn(async () => undefined),
  putPublicLogo: vi.fn(async (_b: Uint8Array, ext: string) => `https://store1.public.blob.vercel-storage.com/company-logos/r.${ext}`),
  isOwnPublicBlobUrl: () => false,
  deleteOwnPublicObject: vi.fn(),
  randomObjectId: () => "0123456789abcdef0123456789abcdef",
}));

vi.mock("@/features/excel-import/domain/judge-import-file", () => ({ judgeImportFile: vi.fn() }));

import { requireDepartmentAdmin, requireStudent, getCurrentUser, getActiveDepartmentAdmin, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deletePrivateObject, putPrivateObject, putPublicLogo } from "@/lib/files/storage";
import { judgeImportFile } from "@/features/excel-import/domain/judge-import-file";
import { limitAuthenticated, RateLimitError } from "@/lib/security/rate-limit";
import { POST as uploadDocument } from "../documents/route";
import { POST as uploadPhoto } from "../profile-photo/route";
import { POST as uploadLogo } from "@/app/api/admin/drives/logo/route";
import { POST as previewImport } from "@/app/api/admin/students/import/route";

const enc = (text: string) => new TextEncoder().encode(text);
const PDF = enc("%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0]);
const HTML = enc("<html><body><script>fetch('/steal?c='+document.cookie)</script></body></html>");
const SVG = enc('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const CSV = enc("MIS NO.,NAME\nMIS1,Asha\n");

function multipart(bytes: Uint8Array, name: string, type: string, fields: Record<string, string> = {}, headers: Record<string, string> = {}) {
  const form = new FormData();
  form.set("file", new File([new Uint8Array(bytes)], name, { type }));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return new Request("https://campushire.test/upload", { method: "POST", body: form, headers }) as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.$transaction).mockImplementation((async (fn: (tx: unknown) => unknown) => fn(prisma)) as never);
  vi.mocked(requireStudent).mockResolvedValue({ user: { id: "user-a" }, student: { id: "student-a" } } as never);
  vi.mocked(requireDepartmentAdmin).mockResolvedValue({ user: { id: "admin-cse" }, department: { id: "dept-cse", code: "CSE" } } as never);
  vi.mocked(getCurrentUser).mockResolvedValue({ id: "admin-cse", role: "DEPT_ADMIN" } as never);
  vi.mocked(getActiveDepartmentAdmin).mockResolvedValue({ departmentId: "dept-cse" } as never);
});

describe("POST /api/students/documents", () => {
  it("returns 429 and Retry-After before reading or storing an over-limit upload", async () => {
    vi.mocked(limitAuthenticated).mockRejectedValueOnce(new RateLimitError(37));
    const response = await uploadDocument(multipart(PDF, "marksheet.pdf", "application/pdf", { kind: "grade-card" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("37");
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("stores a real PDF privately and returns only its reference", async () => {
    const response = await uploadDocument(multipart(PDF, "marksheet.pdf", "application/pdf", { kind: "tenth-marksheet" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, url: "/api/files/clnew000000000000000000001", name: "marksheet.pdf" });
    expect(putPrivateObject).toHaveBeenCalledWith("private/0123456789abcdef0123456789abcdef.pdf", expect.any(Uint8Array), "application/pdf");
    expect(vi.mocked(prisma.storedFile.create).mock.calls[0]![0].data).toMatchObject({
      kind: "TENTH_MARKSHEET",
      studentId: "student-a",
      uploadedById: "user-a",
    });
  });

  it.each([
    ["HTML declared as application/pdf, named .pdf", HTML, "marksheet.pdf", "application/pdf"],
    ["SVG declared as image/png", SVG, "photo.png", "image/png"],
    ["HTML with a double extension", HTML, "marksheet.pdf.html", "text/html"],
  ])("refuses %s — nothing stored", async (_label, bytes, name, type) => {
    const response = await uploadDocument(multipart(bytes, name, type, { kind: "grade-card" }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Upload a PDF, JPEG, PNG or WEBP file.");
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("a valid PNG named .pdf is stored as .png with image/png", async () => {
    await uploadDocument(multipart(PNG, "scan.pdf", "application/pdf", { kind: "grade-card" }));
    expect(putPrivateObject).toHaveBeenCalledWith("private/0123456789abcdef0123456789abcdef.png", expect.any(Uint8Array), "image/png");
  });

  it("refuses an oversized request by its declared length, before reading the body", async () => {
    const response = await uploadDocument(
      multipart(PDF, "big.pdf", "application/pdf", { kind: "grade-card" }, { "content-length": String(50 * 1024 * 1024) })
    );
    expect(response.status).toBe(413);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("refuses an oversized file even without a declared length", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(PDF);
    const response = await uploadDocument(multipart(big, "big.pdf", "application/pdf", { kind: "grade-card" }));
    expect(response.status).toBe(413);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("refuses an unknown document slot", async () => {
    const response = await uploadDocument(multipart(PDF, "x.pdf", "application/pdf", { kind: "../../admin" }));
    expect(response.status).toBe(400);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("refuses a caller who is not a student", async () => {
    vi.mocked(requireStudent).mockRejectedValue(new AuthorizationError("This action requires STUDENT role."));
    const response = await uploadDocument(multipart(PDF, "x.pdf", "application/pdf", { kind: "grade-card" }));
    expect(response.status).toBe(403);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });

  it("a storage failure is reported without internals", async () => {
    vi.mocked(putPrivateObject).mockRejectedValueOnce(new Error("Vercel Blob: token vercel_blob_rw_secret invalid"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await uploadDocument(multipart(PDF, "x.pdf", "application/pdf", { kind: "grade-card" }));
    error.mockRestore();
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toMatch(/vercel|token|blob/i);
    expect(prisma.storedFile.updateMany).toHaveBeenCalled();
  });
});

describe("POST /api/students/profile-photo", () => {
  it("stores a photo privately (it is personal data)", async () => {
    const response = await uploadPhoto(multipart(PNG, "me.png", "image/png"));
    expect(await response.json()).toEqual({ success: true, url: "/api/files/clnew000000000000000000001" });
    expect(vi.mocked(prisma.storedFile.create).mock.calls[0]![0].data).toMatchObject({ kind: "PROFILE_PHOTO" });
  });

  it("refuses a PDF or an SVG as a photo", async () => {
    expect((await uploadPhoto(multipart(PDF, "me.png", "image/png"))).status).toBe(400);
    expect((await uploadPhoto(multipart(SVG, "me.png", "image/png"))).status).toBe(400);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });
});

describe("POST /api/admin/drives/logo (the one public upload)", () => {
  it("stores a real image publicly under a random name with the detected extension", async () => {
    const response = await uploadLogo(multipart(PNG, "logo.svg", "image/svg+xml"));
    expect(response.status).toBe(200);
    expect(putPublicLogo).toHaveBeenCalledWith(expect.any(Uint8Array), "png", "image/png");
  });

  it("refuses SVG (it can carry script) and HTML, whatever they are called", async () => {
    expect((await uploadLogo(multipart(SVG, "logo.png", "image/png"))).status).toBe(400);
    expect((await uploadLogo(multipart(HTML, "logo.png", "image/png"))).status).toBe(400);
    expect(putPublicLogo).not.toHaveBeenCalled();
  });
});

describe("POST /api/admin/students/import", () => {
  it("stores the roster privately and hands back a reference, never a storage URL", async () => {
    vi.mocked(judgeImportFile).mockResolvedValue({ success: true, evaluation: { ready: [], rejected: [], totals: {} } } as never);

    const response = await previewImport(multipart(CSV, "roster.csv", "text/csv"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.fileRef).toBe("/api/files/clnew000000000000000000001");
    expect(JSON.stringify(body)).not.toMatch(/blob\.vercel-storage|private\//);
    expect(vi.mocked(prisma.storedFile.create).mock.calls[0]![0].data).toMatchObject({ kind: "ROSTER_IMPORT", studentId: null });
    // The parser is told the DETECTED format, not the uploader's name.
    expect(vi.mocked(judgeImportFile).mock.calls[0]![1]).toBe("import.csv");
  });

  it("a roster that fails to parse is deleted at once — nothing abandoned", async () => {
    vi.mocked(judgeImportFile).mockResolvedValue({ success: false, error: "File contains no sheets." } as never);

    const response = await previewImport(multipart(CSV, "roster.csv", "text/csv"));

    expect(response.status).toBe(422);
    expect(prisma.storedFile.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "clnew000000000000000000001", deletedAt: null } }));
    expect(deletePrivateObject).toHaveBeenCalled();
  });

  it("refuses HTML renamed .xlsx before storing it", async () => {
    const response = await previewImport(multipart(HTML, "roster.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
    expect(response.status).toBe(400);
    expect(putPrivateObject).not.toHaveBeenCalled();
  });
});
