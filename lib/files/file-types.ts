/**
 * What an uploaded file really is (SEC-007).
 *
 * The browser's Content-Type, the file name and its extension are all chosen
 * by the uploader, so none of them decides anything here. The type is read
 * from the file's own bytes (its signature, plus enough structure to tell a
 * spreadsheet from any other ZIP), the upload is accepted only if that type is
 * one the slot allows, and the stored extension and served Content-Type come
 * from the detected type — never from the request.
 *
 * Explicitly allowed formats, and nothing else:
 *   PDF, JPEG, PNG, WebP              student documents, photos, attachments, logos
 *   XLSX, XLS (legacy OLE), CSV       roster import only
 * Never: HTML, SVG, XML, JavaScript, executables, arbitrary archives — none
 * has a business use here, and HTML/SVG/JS can carry script.
 *
 * Pure (no Node or Next imports): tested directly, runs anywhere.
 */

export type DetectedFileType = "pdf" | "jpeg" | "png" | "webp" | "xlsx" | "xls" | "csv";

export const MIME_TYPES: Record<DetectedFileType, string> = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
};

/** The one extension a stored file of this type gets. */
export const EXTENSIONS: Record<DetectedFileType, string> = {
  pdf: "pdf",
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  xlsx: "xlsx",
  xls: "xls",
  csv: "csv",
};

/** What each upload slot accepts, and how large it may be. */
export const UPLOAD_RULES = {
  PROFILE_PHOTO: { types: ["jpeg", "png", "webp"], maxBytes: 5 * 1024 * 1024 },
  STUDENT_DOCUMENT: { types: ["pdf", "jpeg", "png", "webp"], maxBytes: 5 * 1024 * 1024 },
  ANNOUNCEMENT_ATTACHMENT: { types: ["pdf", "jpeg", "png", "webp"], maxBytes: 5 * 1024 * 1024 },
  COMPANY_LOGO: { types: ["jpeg", "png", "webp"], maxBytes: 2 * 1024 * 1024 },
  ROSTER_IMPORT: { types: ["xlsx", "xls", "csv"], maxBytes: 5 * 1024 * 1024 },
} as const satisfies Record<string, { types: readonly DetectedFileType[]; maxBytes: number }>;

export type UploadSlot = keyof typeof UPLOAD_RULES;

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((b, i) => bytes[offset + i] === b);

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

/** Whether an ASCII name occurs anywhere in the bytes (ZIP entry names are stored plainly). */
function containsAscii(bytes: Uint8Array, text: string): boolean {
  const needle = ascii(text);
  outer: for (let i = 0; i + needle.length <= bytes.length; i++) {
    for (let j = 0; j < needle.length; j++) if (bytes[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

/**
 * CSV has no signature, so it is judged by content: valid UTF-8 text (a BOM
 * allowed), no NUL or other binary control bytes, and nothing a browser would
 * sniff as markup at the start. Deliberately strict — it only ever feeds the
 * roster parser.
 */
function looksLikeCsv(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  // Control characters other than tab, LF, CR mean this is not text.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) return false;
  const head = text.trimStart().slice(0, 64).toLowerCase();
  if (/^<(\?xml|!doctype|html|svg|script|body|head|iframe)/.test(head)) return false;
  // A roster CSV is a header row with at least two fields, then at least one
  // data row. (Text has no signature; this only ever feeds the server-side
  // roster parser and is never served back to a browser.)
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  return lines.length >= 2 && /[,;\t]/.test(lines[0]);
}

/**
 * The file's real type from its bytes, or null when it is none of the
 * allowed formats. Order matters only in that the structural checks (XLSX
 * inside a ZIP) are stricter than their container's signature.
 */
export function detectFileType(bytes: Uint8Array): DetectedFileType | null {
  // PDF: "%PDF-" at byte 0. Browsers tolerate it later in the file; that
  // tolerance is how HTML/PDF polyglots work, so it is not accepted here.
  if (startsWith(bytes, ascii("%PDF-"))) return "pdf";
  // JPEG: SOI marker followed by another marker.
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  // PNG: the full 8-byte signature, then the IHDR chunk.
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) && startsWith(bytes, ascii("IHDR"), 12)) {
    return "png";
  }
  // WebP: RIFF container of type WEBP.
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "webp";
  // XLSX: a ZIP (local file header) holding an OOXML workbook — not any ZIP.
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return containsAscii(bytes, "[Content_Types].xml") && containsAscii(bytes, "xl/workbook")
      ? "xlsx"
      : null;
  }
  // XLS: an OLE2 compound document holding a Workbook stream.
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    const workbook = [..."Workbook"].flatMap((c) => [c.charCodeAt(0), 0]); // UTF-16LE
    const book = [..."Book"].flatMap((c) => [c.charCodeAt(0), 0]);
    const hasStream = (name: number[]) => {
      outer: for (let i = 0; i + name.length <= bytes.length; i++) {
        for (let j = 0; j < name.length; j++) if (bytes[i + j] !== name[j]) continue outer;
        return true;
      }
      return false;
    };
    return hasStream(workbook) || hasStream(book) ? "xls" : null;
  }
  if (looksLikeCsv(bytes)) return "csv";
  return null;
}

export type FileVerdict =
  | { ok: true; type: DetectedFileType; mimeType: string; extension: string; size: number }
  | { ok: false; reason: "EMPTY" | "TOO_LARGE" | "NOT_ALLOWED"; message: string };

/**
 * Judge an upload for a slot: size first (cheap), then the bytes. The
 * message is safe to show; it never echoes the claimed type or name.
 */
export function verifyUpload(slot: UploadSlot, bytes: Uint8Array): FileVerdict {
  const rule = UPLOAD_RULES[slot];
  if (bytes.length === 0) return { ok: false, reason: "EMPTY", message: "The file is empty." };
  if (bytes.length > rule.maxBytes) {
    return {
      ok: false,
      reason: "TOO_LARGE",
      message: `The file must be smaller than ${Math.round(rule.maxBytes / (1024 * 1024))}MB.`,
    };
  }
  const type = detectFileType(bytes);
  if (!type || !(rule.types as readonly DetectedFileType[]).includes(type)) {
    return { ok: false, reason: "NOT_ALLOWED", message: allowedMessage(slot) };
  }
  return { ok: true, type, mimeType: MIME_TYPES[type], extension: EXTENSIONS[type], size: bytes.length };
}

export function allowedMessage(slot: UploadSlot): string {
  const names = UPLOAD_RULES[slot].types.map((t) => (t === "jpeg" ? "JPEG" : t.toUpperCase()));
  return `Upload a ${names.slice(0, -1).join(", ")}${names.length > 1 ? " or " : ""}${names[names.length - 1]} file.`;
}

/**
 * Reject an obviously oversized request before reading its body: the declared
 * Content-Length of the whole multipart request, with room for the form
 * boundary and fields. The file's own size is checked again after reading.
 */
export function requestTooLarge(contentLength: string | null, slot: UploadSlot): boolean {
  const declared = Number(contentLength ?? "");
  return Number.isFinite(declared) && declared > UPLOAD_RULES[slot].maxBytes + 64 * 1024;
}
