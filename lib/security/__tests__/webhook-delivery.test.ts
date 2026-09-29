import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    webhookDelivery: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import { claimWebhookDelivery, completeWebhookDelivery, failWebhookDelivery } from "../webhook-delivery";

const db = prisma.webhookDelivery as unknown as {
  create: ReturnType<typeof vi.fn>;
  findUnique: ReturnType<typeof vi.fn>;
  updateMany: ReturnType<typeof vi.fn>;
};
const duplicate = () => new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "6" });
const body = '{ "type": "user.deleted", "data": { "id": "u" } }';

beforeEach(() => {
  vi.clearAllMocks();
  db.create.mockResolvedValue({});
  db.updateMany.mockResolvedValue({ count: 1 });
});

describe("shared webhook delivery ledger", () => {
  it("claims a signed ID with only a hash of the raw body", async () => {
    expect(await claimWebhookDelivery("msg_one", "user.deleted", body)).toBe("claimed");
    expect(db.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      id: "msg_one", eventType: "user.deleted", status: "PROCESSING",
      bodyHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    }) });
    expect(JSON.stringify(db.create.mock.calls)).not.toContain(body);
  });

  it("acknowledges a processed delivery without reclaiming it", async () => {
    db.create.mockRejectedValue(duplicate());
    const hash = (await import("node:crypto")).createHash("sha256").update(body).digest("hex");
    db.findUnique.mockResolvedValue({ bodyHash: hash, eventType: "user.deleted", status: "PROCESSED" });
    expect(await claimWebhookDelivery("msg_one", "user.deleted", body)).toBe("processed");
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it("keeps a concurrent request busy and reclaims a failed delivery with compare-and-set", async () => {
    db.create.mockRejectedValue(duplicate());
    const hash = (await import("node:crypto")).createHash("sha256").update(body).digest("hex");
    const updatedAt = new Date();
    db.findUnique.mockResolvedValue({ bodyHash: hash, eventType: "user.deleted", status: "PROCESSING", updatedAt });
    expect(await claimWebhookDelivery("msg_one", "user.deleted", body)).toBe("busy");
    db.findUnique.mockResolvedValue({ bodyHash: hash, eventType: "user.deleted", status: "FAILED", updatedAt });
    expect(await claimWebhookDelivery("msg_one", "user.deleted", body)).toBe("claimed");
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: "msg_one", status: "FAILED", updatedAt },
      data: { status: "PROCESSING", attempts: { increment: 1 }, processedAt: null },
    });
  });

  it("refuses a reused ID with changed signed content", async () => {
    db.create.mockRejectedValue(duplicate());
    db.findUnique.mockResolvedValue({ bodyHash: "other", eventType: "user.deleted" });
    expect(await claimWebhookDelivery("msg_one", "user.deleted", body)).toBe("mismatch");
  });

  it("propagates database failures and records success or failure", async () => {
    db.create.mockRejectedValue(new Error("database unavailable"));
    await expect(claimWebhookDelivery("msg_one", "user.deleted", body)).rejects.toThrow();
    await completeWebhookDelivery("msg_one");
    await failWebhookDelivery("msg_two");
    expect(db.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "msg_one", status: "PROCESSING" },
      data: expect.objectContaining({ status: "PROCESSED" }),
    }));
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: "msg_two", status: "PROCESSING" }, data: { status: "FAILED" },
    });
  });
});
