import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { del, get } from "@vercel/blob";
import type { User } from "@prisma/client";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, getCurrentUser: vi.fn() };
});

import { prisma } from "@/lib/prisma";
import { AuthenticationError, getCurrentUser } from "@/lib/auth";
import { GET } from "@/app/api/files/[id]/route";
import { createWorld, type World } from "../integration/fixtures";
import { fileRef, markAttached, releaseFile, releaseReplaced, storePrivateUpload } from "@/lib/files/stored-files";

const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF");
const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;

let cse: World;
let itDepartment: World;
let owner: User;
let other: User;
let ownerStudentId: string;
const userIds: string[] = [];
const fileIds: string[] = [];
const paths: string[] = [];

async function studentUser(world: World, studentId: string, label: string): Promise<User> {
  const user = await prisma.user.create({ data: {
    clerkId: `it_live_file_${label}_${randomBytes(5).toString("hex")}`,
    email: `livefile.${label}.${randomBytes(5).toString("hex")}@integration.test`,
    role: "STUDENT",
  } });
  userIds.push(user.id);
  await prisma.student.update({ where: { id: studentId }, data: { userId: user.id } });
  return user;
}

async function upload() {
  const file = await storePrivateUpload({
    kind: "TENTH_MARKSHEET", bytes: PDF, originalName: "../../marksheet.html",
    uploadedById: owner.id, studentId: ownerStudentId, departmentId: cse.department.id,
  });
  fileIds.push(file.id);
  paths.push(file.pathname);
  return file;
}

async function requestAs(user: User | null, id: string): Promise<Response> {
  if (user) vi.mocked(getCurrentUser).mockResolvedValue(user);
  else vi.mocked(getCurrentUser).mockRejectedValue(new AuthenticationError());
  return GET(new Request(`http://localhost/api/files/${id}`), { params: Promise.resolve({ id }) });
}

beforeAll(async () => {
  if (!token) throw new Error("BLOB_PRIVATE_READ_WRITE_TOKEN is required for live file tests");
  cse = await createWorld();
  itDepartment = await createWorld();
  const a = await cse.student({ name: "Live File Owner" });
  const b = await cse.student({ name: "Live File Other" });
  ownerStudentId = a.id;
  owner = await studentUser(cse, a.id, "owner");
  other = await studentUser(cse, b.id, "other");
  await prisma.departmentAdmin.createMany({ data: [
    { userId: cse.admin.id, departmentId: cse.department.id, status: "ACTIVE" },
    { userId: itDepartment.admin.id, departmentId: itDepartment.department.id, status: "ACTIVE" },
  ] });
});

afterAll(async () => {
  // The test owns only these random paths and fixture rows. Clean them even if
  // an assertion fails midway; a failed Blob deletion is surfaced to Vitest.
  if (token) for (const pathname of paths) await del(pathname, { token });
  if (ownerStudentId) await prisma.studentAcademic.updateMany({ where: { studentId: ownerStudentId }, data: { tenthMarksheetUrl: null } });
  await prisma.auditLog.deleteMany({ where: { userId: { in: [...userIds, cse?.admin.id, itDepartment?.admin.id].filter((id): id is string => Boolean(id)) } } });
  await prisma.storedFile.deleteMany({ where: { id: { in: fileIds } } });
  await prisma.departmentAdmin.deleteMany({ where: { userId: { in: [cse?.admin.id, itDepartment?.admin.id].filter((id): id is string => Boolean(id)) } } });
  await prisma.student.updateMany({ where: { userId: { in: userIds } }, data: { userId: null } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await cse?.cleanup();
  await itDepartment?.cleanup();
});

describe("real private Blob + Neon + authenticated file route", () => {
  it("enforces ownership and department, audits results, expires and revokes old objects", async () => {
    const first = await upload();
    await prisma.$transaction(async (tx) => {
      await markAttached([first.id], new Date(), tx);
      await tx.studentAcademic.update({ where: { studentId: ownerStudentId }, data: { tenthMarksheetUrl: fileRef(first.id) } });
    });

    const firstObject = await get(first.pathname, { access: "private", token: token!, useCache: false });
    expect(firstObject?.statusCode).toBe(200);
    expect(firstObject?.blob.url).toContain(".private.blob.vercel-storage.com/");
    expect((await fetch(firstObject!.blob.url, { redirect: "manual", cache: "no-store" })).status).toBe(403);

    expect((await requestAs(null, first.id)).status).toBe(401);
    expect((await requestAs(other, first.id)).status).toBe(404);
    expect((await requestAs(itDepartment.admin, first.id)).status).toBe(404);
    expect((await requestAs(owner, "clguessed000000000000000001")).status).toBe(404);

    const own = await requestAs(owner, first.id);
    expect(own.status).toBe(200);
    expect(own.headers.get("cache-control")).toContain("no-store");
    expect(own.headers.get("content-disposition")).toContain("marksheet.pdf");
    expect(await own.text()).toContain("%PDF-1.7");
    expect((await requestAs(cse.admin, first.id)).status).toBe(200);

    const logged = await prisma.auditLog.findMany({ where: { entityId: first.id }, select: { action: true } });
    expect(logged.filter((row) => row.action === "FILE_ACCESS").length).toBeGreaterThanOrEqual(2);
    expect(logged.filter((row) => row.action === "FILE_ACCESS_DENIED").length).toBeGreaterThanOrEqual(2);

    const pending = await upload();
    expect((await requestAs(owner, pending.id)).status).toBe(200);
    await prisma.storedFile.update({ where: { id: pending.id }, data: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } });
    expect((await requestAs(owner, pending.id)).status).toBe(404);
    expect(await releaseFile(pending.id, new Date(), true)).toBe(true);
    expect(await get(pending.pathname, { access: "private", token: token!, useCache: false })).toBeNull();

    const replacement = await upload();
    await prisma.$transaction(async (tx) => {
      await markAttached([replacement.id], new Date(), tx);
      await tx.studentAcademic.update({ where: { studentId: ownerStudentId }, data: { tenthMarksheetUrl: fileRef(replacement.id) } });
    });
    await releaseReplaced([fileRef(first.id)], [fileRef(replacement.id)]);
    expect((await requestAs(owner, first.id)).status).toBe(404);
    expect(await get(first.pathname, { access: "private", token: token!, useCache: false })).toBeNull();
    expect((await requestAs(owner, replacement.id)).status).toBe(200);

    // An abandoned roster preview is server-only, expires after an hour, and
    // its bytes are physically removed from the private store.
    const roster = await storePrivateUpload({
      kind: "ROSTER_IMPORT", bytes: new TextEncoder().encode("MIS,NAME\n1,A\n"),
      originalName: "roster.xlsx", uploadedById: cse.admin.id,
      studentId: null, departmentId: cse.department.id,
    });
    fileIds.push(roster.id);
    paths.push(roster.pathname);
    expect((await requestAs(cse.admin, roster.id)).status).toBe(404);
    await prisma.storedFile.update({ where: { id: roster.id }, data: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } });
    expect(await releaseFile(roster.id, new Date(), true)).toBe(true);
    expect(await get(roster.pathname, { access: "private", token: token!, useCache: false })).toBeNull();
  });
});
