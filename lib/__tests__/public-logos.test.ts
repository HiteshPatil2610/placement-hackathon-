import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: { drive: { findFirst: vi.fn() } } }));
vi.mock("@/lib/files/storage", () => ({
  isOwnPublicBlobUrl: (url: string) => url.startsWith("https://ours.public.blob.vercel-storage.com/"),
  deleteOwnPublicObject: vi.fn(async () => true),
}));

import { prisma } from "@/lib/prisma";
import { deleteOwnPublicObject } from "@/lib/files/storage";
import { releaseUnusedPublicLogo } from "@/lib/files/public-logos";

const old = "https://ours.public.blob.vercel-storage.com/company-logos/old.png";

beforeEach(() => vi.resetAllMocks());

describe("public company logo replacement", () => {
  it("deletes the old owned logo only after no drive references it", async () => {
    vi.mocked(prisma.drive.findFirst).mockResolvedValue(null);
    await releaseUnusedPublicLogo(old, "https://ours.public.blob.vercel-storage.com/company-logos/new.png");
    expect(deleteOwnPublicObject).toHaveBeenCalledWith(old);
  });

  it("keeps a shared logo and ignores outside or unchanged URLs", async () => {
    vi.mocked(prisma.drive.findFirst).mockResolvedValue({ id: "other-drive" } as never);
    await releaseUnusedPublicLogo(old, null);
    await releaseUnusedPublicLogo(old, old);
    await releaseUnusedPublicLogo("https://outside.example/logo.png", null);
    await releaseUnusedPublicLogo("https://ours.public.blob.vercel-storage.com/student-documents/legacy.pdf", null);
    expect(deleteOwnPublicObject).not.toHaveBeenCalled();
    expect(prisma.drive.findFirst).toHaveBeenCalledTimes(1);
  });
});
