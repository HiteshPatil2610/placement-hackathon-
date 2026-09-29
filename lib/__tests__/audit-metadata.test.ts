import { describe, expect, it, vi } from "vitest";
import { AuditAction, createAuditLogInTransaction, parseSafeAuditMetadata, sanitizeAuditMetadata } from "../audit";

describe("audit metadata", () => {
  it("removes credentials, signed URLs, email and request bodies at any depth", () => {
    const metadata = sanitizeAuditMetadata({
      result: "DENIED",
      email: "student@example.edu",
      nested: [{ token: "secret-token", url: "https://blob.example/file?signature=secret" }],
      payload: { document: "full private marksheet" },
      note: "Bearer abcdefghijklmnopqrstuvwxyz",
    });
    const serialized = JSON.stringify(metadata);
    expect(metadata.result).toBe("DENIED");
    for (const secret of ["student@example.edu", "secret-token", "https://blob.example", "full private marksheet", "Bearer abcdef"]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("writes an append-only audit event with an explicit denial result", async () => {
    const create = vi.fn();
    await createAuditLogInTransaction({ auditLog: { create } } as never, {
      action: AuditAction.FILE_ACCESS_DENIED,
      entityType: "StoredFile",
      entityId: "file-1",
      metadata: { reason: "other-student", signedUrl: "https://blob.example/private?token=secret" },
    }, "actor-1");
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({
      userId: "actor-1", action: "FILE_ACCESS_DENIED", result: "DENIED",
      entityType: "StoredFile", entityId: "file-1",
      metadata: '{"reason":"other-student","signedUrl":"[REDACTED]"}',
    }) });
  });

  it("redacts legacy metadata when read", () => {
    expect(parseSafeAuditMetadata('{"email":"old@example.edu","note":"https://blob.example/signed?token=x"}'))
      .toEqual({ email: "[REDACTED]", note: "[REDACTED]" });
    expect(parseSafeAuditMetadata("not json")).toBeNull();
  });
});
