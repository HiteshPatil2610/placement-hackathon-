import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: { auditLog: { create: vi.fn() } } }));

import { prisma } from "@/lib/prisma";
import { recordDeniedSecurityEvent } from "../security-events";

describe("security denial events", () => {
  it("records a failed authorization without a user-supplied URL or token", async () => {
    await recordDeniedSecurityEvent({
      actorId: "actor-1",
      category: "FORBIDDEN_RESOURCE",
      entityType: "StoredFile",
      entityId: "https://blob.example/file?token=secret",
    });
    const data = vi.mocked(prisma.auditLog.create).mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "actor-1", action: "SECURITY_DENIED", result: "DENIED", entityId: null });
    expect(JSON.stringify(data)).not.toContain("https://blob.example");
    expect(JSON.stringify(data)).not.toContain("secret");
  });
});
