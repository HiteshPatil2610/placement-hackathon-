import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PROCESSING_LEASE_MS = 5 * 60 * 1000;

export type DeliveryClaim = "claimed" | "processed" | "busy" | "mismatch";

/** A unique DB row serializes delivery claims across serverless instances. */
export async function claimWebhookDelivery(id: string, eventType: string, rawBody: string): Promise<DeliveryClaim> {
  const bodyHash = createHash("sha256").update(rawBody, "utf8").digest("hex");
  try {
    await prisma.webhookDelivery.create({
      data: { id, eventType, bodyHash, status: "PROCESSING" },
    });
    return "claimed";
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }

  const previous = await prisma.webhookDelivery.findUnique({ where: { id } });
  if (!previous) return "busy";
  if (previous.bodyHash !== bodyHash || previous.eventType !== eventType) return "mismatch";
  if (previous.status === "PROCESSED") return "processed";
  const staleBefore = new Date(Date.now() - PROCESSING_LEASE_MS);
  if (previous.status === "PROCESSING" && previous.updatedAt > staleBefore) return "busy";

  // Compare-and-set prevents two retries from simultaneously taking a failed
  // or expired lease. A handler must finish within the five-minute lease.
  const claimed = await prisma.webhookDelivery.updateMany({
    where: { id, status: previous.status, updatedAt: previous.updatedAt },
    data: { status: "PROCESSING", attempts: { increment: 1 }, processedAt: null },
  });
  return claimed.count === 1 ? "claimed" : "busy";
}

export async function completeWebhookDelivery(id: string): Promise<void> {
  const result = await prisma.webhookDelivery.updateMany({
    where: { id, status: "PROCESSING" },
    data: { status: "PROCESSED", processedAt: new Date() },
  });
  if (result.count !== 1) throw new Error("Webhook delivery completion conflict");
}

export async function failWebhookDelivery(id: string): Promise<void> {
  await prisma.webhookDelivery.updateMany({
    where: { id, status: "PROCESSING" },
    data: { status: "FAILED" },
  });
}
