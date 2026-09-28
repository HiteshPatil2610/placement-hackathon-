import { del, get, put } from "@vercel/blob";
import { blobPublicHost } from "@/lib/security/headers";

/**
 * The only module that talks to Vercel Blob (SEC-003).
 *
 *  - PRIVATE objects (student documents, photos, announcement attachments,
 *    roster imports): `access: "private"`, a random key chosen by the caller,
 *    never overwritten, read back only here with the server's token. A
 *    private blob's URL is not readable without that token, so possessing it
 *    grants nothing — `/api/files/<id>` is the only way in.
 *  - PUBLIC objects (company logos only): random key under company-logos/.
 *
 * Tokens: `BLOB_PRIVATE_READ_WRITE_TOKEN` when private files live in their
 * own store (Vercel can fix a store's access mode), otherwise the main
 * `BLOB_READ_WRITE_TOKEN`. Tokens never leave the server.
 */

export class StorageUnavailableError extends Error {
  constructor() {
    super("File storage is not configured.");
    this.name = "StorageUnavailableError";
  }
}

function publicToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new StorageUnavailableError();
  return token;
}

function privateToken(): string {
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new StorageUnavailableError();
  return token;
}

/** 128 random bits as 32 lower-case hex characters. */
export function randomObjectId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function putPrivateObject(pathname: string, bytes: Uint8Array, contentType: string): Promise<void> {
  await put(pathname, Buffer.from(bytes), {
    access: "private",
    token: privateToken(),
    contentType,
    addRandomSuffix: false,
    // A random key never collides; if one ever did, refuse rather than replace.
    allowOverwrite: false,
  });
}

/** The object's bytes as a stream, or null when it does not exist. */
export async function readPrivateObject(
  pathname: string
): Promise<{ stream: ReadableStream<Uint8Array>; size: number } | null> {
  const result = await get(pathname, { access: "private", token: privateToken(), useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return { stream: result.stream, size: result.blob.size };
}

export async function deletePrivateObject(pathname: string): Promise<void> {
  await del(pathname, { token: privateToken() });
}

/** Upload a company logo; returns its public URL. */
export async function putPublicLogo(bytes: Uint8Array, extension: string, contentType: string): Promise<string> {
  const blob = await put(`company-logos/${randomObjectId()}.${extension}`, Buffer.from(bytes), {
    access: "public",
    token: publicToken(),
    contentType,
    addRandomSuffix: false,
    allowOverwrite: false,
  });
  return blob.url;
}

/**
 * Whether a URL is an object in THIS project's public store (a legacy file
 * URL written before files became private). Never any other host.
 */
export function isOwnPublicBlobUrl(url: string): boolean {
  const host = blobPublicHost(process.env.BLOB_READ_WRITE_TOKEN);
  if (!host) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === host;
  } catch {
    return false;
  }
}

/** Delete a legacy public object by URL — only ever one in this project's store. */
export async function deleteOwnPublicObject(url: string): Promise<boolean> {
  if (!isOwnPublicBlobUrl(url)) return false;
  await del(url, { token: publicToken() });
  return true;
}
