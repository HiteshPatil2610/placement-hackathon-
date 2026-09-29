import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { del, get, put } from "@vercel/blob";
import { randomBytes } from "node:crypto";
import { parse } from "dotenv";
import { readFileSync, existsSync } from "node:fs";

/** Real stores only. Production public use requires an explicit run flag. */
const env = existsSync(".env.blob-test.local") ? parse(readFileSync(".env.blob-test.local")) : {};
const privateToken = process.env.BLOB_TEST_PRIVATE_TOKEN ?? env.BLOB_TEST_PRIVATE_TOKEN;
const publicToken = process.env.BLOB_TEST_PUBLIC_TOKEN ?? env.BLOB_TEST_PUBLIC_TOKEN;
const staging = process.env.BLOB_TEST_STAGING ?? env.BLOB_TEST_STAGING;
const productionPublicAuthorized = process.env.BLOB_TEST_PRODUCTION_PUBLIC_AUTHORIZED === "true";

describe("real staging Vercel Blob", () => {
  let privateFile: Awaited<ReturnType<typeof put>> | undefined;
  let publicFile: Awaited<ReturnType<typeof put>> | undefined;

  beforeAll(() => {
    if ((staging !== "true" && !productionPublicAuthorized) || !privateToken || !publicToken || privateToken === publicToken) {
      throw new Error("Two distinct Blob tokens and a staging or explicit production-public authorization flag are required");
    }
  });
  afterAll(async () => {
    if (privateFile) await del(privateFile.url, { token: privateToken });
    if (publicFile) await del(publicFile.url, { token: publicToken });
  });

  it("private bytes need the private token; public logo bytes remain public", async () => {
    const name = randomBytes(16).toString("hex");
    privateFile = await put(`private/${name}.pdf`, Buffer.from("%PDF-1.7\n%%EOF"), {
      access: "private", token: privateToken!, addRandomSuffix: false, allowOverwrite: false, contentType: "application/pdf",
    });
    publicFile = await put(`company-logos/${name}.png`, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), {
      access: "public", token: publicToken!, addRandomSuffix: false, allowOverwrite: false, contentType: "image/png",
    });
    expect(privateFile.pathname).toMatch(/^private\/[0-9a-f]{32}\.pdf$/);
    expect(privateFile.url).toContain(".private.blob.vercel-storage.com/");
    const direct = await fetch(privateFile.url, { redirect: "manual", cache: "no-store" });
    expect([401, 403, 404]).toContain(direct.status);
    const authorized = await get(privateFile.pathname, { access: "private", token: privateToken!, useCache: false });
    expect(authorized?.statusCode).toBe(200);
    expect(publicFile.url).toContain(".public.blob.vercel-storage.com/");
    expect((await fetch(publicFile.url, { cache: "no-store" })).status).toBe(200);
    await del(publicFile.url, { token: publicToken! });
    expect([403, 404]).toContain((await fetch(publicFile.url, { redirect: "manual", cache: "no-store" })).status);
    publicFile = undefined;
    await del(privateFile.url, { token: privateToken! });
    expect(await get(privateFile.pathname, { access: "private", token: privateToken!, useCache: false })).toBeNull();
    privateFile = undefined;
  });
});
