import { describe, it, expect, beforeAll, afterAll } from "vitest";

/**
 * SEC-001 legacy-data cleanup against a real database (the Neon test
 * branch). A student row written before http(s) was enforced — planted here
 * directly, bypassing the schemas the way old data did — is found by the
 * scan and cleared by the nullify step; a safe link on the same row, and
 * every other column, is left exactly as it was.
 */

import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import { nullifyUnsafeUrls, scanStoredUrls } from "@/lib/security/unsafe-url-cleanup";

let world: World;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  await world?.cleanup();
});

describe("SEC-001 legacy URL cleanup", () => {
  it("finds a stored javascript: link, reports no value, and clears only it", async () => {
    const legacy = await world.student({ name: "Legacy Link" });
    await prisma.student.update({
      where: { id: legacy.id },
      data: {
        linkedinUrl: "javascript:alert(document.cookie)",
        githubUrl: "https://github.com/legacy",
        portfolioUrl: "  JaVaScRiPt:alert(1)",
      },
    });
    const clean = await world.student({ name: "Clean Link" });
    await prisma.student.update({
      where: { id: clean.id },
      data: { linkedinUrl: "https://linkedin.com/in/clean" },
    });

    const scan = await scanStoredUrls(prisma);
    const ours = scan
      .flatMap((column) => column.findings)
      .filter((finding) => finding.id === legacy.id || finding.id === clean.id);

    expect(ours).toEqual(
      expect.arrayContaining([
        { model: "student", column: "linkedinUrl", id: legacy.id, problem: "javascript" },
        { model: "student", column: "portfolioUrl", id: legacy.id, problem: "javascript" },
      ])
    );
    expect(ours).toHaveLength(2);
    // The report holds kinds, never payloads.
    expect(JSON.stringify(ours)).not.toContain("alert");

    expect(await nullifyUnsafeUrls(prisma, ours)).toBe(2);

    const after = await prisma.student.findUniqueOrThrow({
      where: { id: legacy.id },
      select: { name: true, linkedinUrl: true, githubUrl: true, portfolioUrl: true },
    });
    expect(after).toEqual({
      name: "Legacy Link",
      linkedinUrl: null,
      githubUrl: "https://github.com/legacy",
      portfolioUrl: null,
    });
    const untouched = await prisma.student.findUniqueOrThrow({ where: { id: clean.id }, select: { linkedinUrl: true } });
    expect(untouched.linkedinUrl).toBe("https://linkedin.com/in/clean");

    // Running it again changes nothing.
    expect(await nullifyUnsafeUrls(prisma, ours)).toBe(0);
  });

  it("clears a stored data: document URL on a related table", async () => {
    const owner = await world.student({ name: "Legacy Doc" });
    const project = await prisma.studentProject.create({
      data: {
        studentId: owner.id,
        title: "Old project",
        description: "d",
        technologiesUsed: "TS",
        projectUrl: "data:text/html,<script>alert(1)</script>",
      },
    });

    const findings = (await scanStoredUrls(prisma))
      .flatMap((column) => column.findings)
      .filter((finding) => finding.id === project.id);
    expect(findings).toEqual([{ model: "studentProject", column: "projectUrl", id: project.id, problem: "data" }]);

    expect(await nullifyUnsafeUrls(prisma, findings)).toBe(1);
    const after = await prisma.studentProject.findUniqueOrThrow({ where: { id: project.id } });
    expect(after.projectUrl).toBeNull();
    expect(after.title).toBe("Old project");
  });
});
