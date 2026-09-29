import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { PublicError, logSafeError, safeActionFailure, safeClientError, safePersistedErrorCode } from "../safe-errors";

describe("safe error boundary", () => {
  it("returns stable safe codes without serializing Prisma details", () => {
    const prismaError = Object.assign(new Error('Unique constraint failed on table "Student" at /app/prisma/schema.prisma'), {
      name: "PrismaClientKnownRequestError", code: "P2002", meta: { target: ["Student_email_key"] },
    });
    const result = safeActionFailure(prismaError);
    expect(result).toEqual({ success: false, code: "CONFLICT", error: "The requested change conflicts with an existing record." });
    expect(JSON.stringify(result)).not.toMatch(/Student|schema|constraint|email|prisma/i);
  });

  it("does not trust unknown error messages or Zod issue content", () => {
    expect(safeClientError(new Error("password=secret; SQL SELECT * FROM User"))).toEqual({
      code: "INTERNAL_ERROR", message: "Something went wrong. Please try again.",
    });
    const validation = new ZodError([{ code: "custom", path: ["email"], message: "private@example.com" }]);
    expect(safeClientError(validation)).toEqual({ code: "VALIDATION_ERROR", message: "Please check the submitted information." });
    expect(safeClientError(new PublicError("NOT_FOUND"))).toEqual({ code: "NOT_FOUND", message: "The requested item was not found." });
  });

  it("logs only bounded diagnostic labels and codes", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    logSafeError("Profile update failed", new Error("secret token /internal/path"));
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret|internal\/path/);
    expect(log).toHaveBeenCalledWith("Profile update failed", { kind: "UnexpectedError", code: "INTERNAL_ERROR" });
    log.mockRestore();
  });

  it("scrubs exception text already persisted by old dispatches", () => {
    expect(safePersistedErrorCode('SQL error at /internal/schema.prisma')).toBe('INTERNAL_ERROR');
    expect(safePersistedErrorCode('RATE_LIMITED')).toBe('RATE_LIMITED');
    expect(safePersistedErrorCode(null)).toBeNull();
  });
});
