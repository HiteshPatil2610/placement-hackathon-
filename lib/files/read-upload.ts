import { requestTooLarge, UPLOAD_RULES, type UploadSlot } from "./file-types";
import { BodyTooLargeError, readBoundedBytes } from "./bounded-read";

/**
 * Read the single `file` field of a multipart upload, cheaply refusing an
 * oversized request before the body is parsed (the declared Content-Length),
 * and again by the file's real size. Returns the bytes for type detection;
 * nothing here trusts the file's name or declared type.
 */
export type ReadUpload =
  | { ok: true; bytes: Uint8Array; name: string; form: FormData }
  | { ok: false; status: 400 | 413; error: string };

export async function readUpload(request: Request, slot: UploadSlot): Promise<ReadUpload> {
  const limitMb = Math.round(UPLOAD_RULES[slot].maxBytes / (1024 * 1024));
  const tooLarge = { ok: false as const, status: 413 as const, error: `The file must be smaller than ${limitMb}MB.` };

  if (requestTooLarge(request.headers.get("content-length"), slot)) return tooLarge;

  let form: FormData;
  try {
    const bytes = await readBoundedBytes(request.body, UPLOAD_RULES[slot].maxBytes + 64 * 1024);
    form = await new Response(Buffer.from(bytes), { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
  } catch (error) {
    if (error instanceof BodyTooLargeError) return tooLarge;
    return { ok: false, status: 400, error: "No file provided" };
  }
  return readUploadFromForm(form, slot);
}

export async function readUploadFromForm(form: FormData, slot: UploadSlot): Promise<ReadUpload> {
  const limitMb = Math.round(UPLOAD_RULES[slot].maxBytes / (1024 * 1024));
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, status: 400, error: "No file provided" };
  if (file.size > UPLOAD_RULES[slot].maxBytes) {
    return { ok: false, status: 413, error: `The file must be smaller than ${limitMb}MB.` };
  }
  return { ok: true, bytes: new Uint8Array(await file.arrayBuffer()), name: file.name, form };
}
