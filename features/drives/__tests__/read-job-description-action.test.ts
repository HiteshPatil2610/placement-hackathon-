import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    department: { findMany: vi.fn() },
    skill: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/auth", () => {
  class AuthenticationError extends Error {}
  class AuthorizationError extends Error {}
  return { requireAnyRole: vi.fn(), AuthenticationError, AuthorizationError };
});

import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireAnyRole } from "@/lib/auth";
import { readJobDescriptionText } from "../actions/read-job-description";

const JD = "Job Title: Data Analyst\nSkills: SQL, Power BI and Python. Minimum CGPA of 6.5. Open to IT branch students.";

describe("readJobDescriptionText", () => {
  beforeEach(() => {
    vi.mocked(requireAnyRole).mockReset().mockResolvedValue({ id: "u1", role: "DEPT_ADMIN" } as never);
    vi.mocked(prisma.department.findMany).mockReset().mockResolvedValue([{ id: "d-it", code: "IT", name: "Information Technology" }] as never);
    vi.mocked(prisma.skill.findMany).mockReset().mockResolvedValue([{ name: "SQL" }] as never);
  });

  it("is for Super Admins and department admins only", async () => {
    await readJobDescriptionText(JD);
    expect(requireAnyRole).toHaveBeenCalledWith(["SUPER_ADMIN", "DEPT_ADMIN"]);
  });

  it("refuses a student, before reading anything", async () => {
    vi.mocked(requireAnyRole).mockRejectedValue(new AuthorizationError("This action requires one of the following roles"));
    const result = await readJobDescriptionText(JD);
    expect(result.success).toBe(false);
    expect(prisma.department.findMany).not.toHaveBeenCalled();
  });

  it("reads the text against active departments and approved skills", async () => {
    const result = await readJobDescriptionText(JD);
    expect(prisma.department.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
    expect(prisma.skill.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "APPROVED" } }));
    if (!result.success) throw new Error(result.error);
    const fields = Object.fromEntries(result.reading.suggestions.map((suggestion) => [suggestion.field, suggestion.value]));
    expect(fields.roleName).toBe("Data Analyst");
    expect(fields.skills).toEqual(["SQL", "Power BI", "Python"]);
    expect(fields.minCGPA).toBe(6.5);
    expect(fields.departments).toEqual({ all: false, ids: ["d-it"], codes: ["IT"] });
  });

  it("refuses text that is too short or too long", async () => {
    expect(await readJobDescriptionText("Java")).toMatchObject({ success: false, error: expect.stringMatching(/at least a sentence/) });
    expect(await readJobDescriptionText("x".repeat(60_001))).toMatchObject({ success: false, error: expect.stringMatching(/more than 60,000/) });
    expect(await readJobDescriptionText(42 as unknown as string)).toMatchObject({ success: false });
  });
});
