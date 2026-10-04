import { del, get, put } from "@vercel/blob";
import { blobPublicHostFromEnv } from "@/lib/security/headers";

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
 * Credentials, per store: a read-write token (`BLOB_PRIVATE_READ_WRITE_TOKEN`,
 * `BLOB_READ_WRITE_TOKEN`; local development) or, on Vercel, a store id
 * (`BLOB_PRIVATE_STORE_ID`, `BLOB_PUBLIC_STORE_ID`) that the SDK pairs with
 * the deployment's short-lived OIDC token. A token wins when both are set.
 * The private store is dedicated; the public one holds logos and legacy
 * files only. Credentials never leave the server.
 */

type BlobCredentials = { token: string } | { storeId: string };

export class StorageUnavailableError extends Error {
  constructor() {
    super("File storage is not configured.");
    this.name = "StorageUnavailableError";
  }
}

function credentials(token: string | undefined, storeId: string | undefined): BlobCredentials {
  if (token) return { token };
  if (storeId) return { storeId };
  throw new StorageUnavailableError();
}

function publicCredentials(): BlobCredentials {
  return credentials(process.env.BLOB_READ_WRITE_TOKEN, process.env.BLOB_PUBLIC_STORE_ID);
}

function privateCredentials(): BlobCredentials {
  return credentials(process.env.BLOB_PRIVATE_READ_WRITE_TOKEN, process.env.BLOB_PRIVATE_STORE_ID);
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
    ...privateCredentials(),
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
  const result = await get(pathname, { access: "private", ...privateCredentials(), useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return { stream: result.stream, size: result.blob.size };
}

export async function deletePrivateObject(pathname: string): Promise<void> {
  await del(pathname, { ...privateCredentials() });
}

/** Upload a company logo; returns its public URL. */
export async function putPublicLogo(bytes: Uint8Array, extension: string, contentType: string): Promise<string> {
  const blob = await put(`company-logos/${randomObjectId()}.${extension}`, Buffer.from(bytes), {
    access: "public",
    ...publicCredentials(),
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
  const host = blobPublicHostFromEnv(process.env);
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
  await del(url, { ...publicCredentials() });
  return true;
}
