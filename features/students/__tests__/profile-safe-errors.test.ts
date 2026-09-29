import { describe, expect, it, vi } from "vitest";
import { requireStudent } from "@/lib/auth";
import { updatePersonalInfo } from "../actions/profile-personal";

vi.mock("@/lib/auth", () => ({ requireStudent: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("../domain/after-profile-save", () => ({ afterStudentProfileSave: vi.fn() }));

describe("profile action error boundary", () => {
  it("never sends a raw Prisma exception to the browser", async () => {
    const raw = Object.assign(new Error('SQL failed at /internal/schema.prisma on table "Student"'), {
      name: "PrismaClientKnownRequestError", code: "P2002", meta: { target: ["Student_email_key"] },
    });
    vi.mocked(requireStudent).mockRejectedValueOnce(raw);
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await updatePersonalInfo({} as never);
    expect(response).toEqual({ success: false, error: "The requested change conflicts with an existing record." });
    expect(JSON.stringify(response)).not.toMatch(/SQL|internal|schema|Student|email_key/i);
    expect(JSON.stringify(logger.mock.calls)).not.toMatch(/SQL|internal|schema|Student|email_key/i);
    logger.mockRestore();
  });
});
