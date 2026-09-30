/**
 * The uploader's original file name (SEC-007).
 *
 * Untrusted: it never becomes a storage path (object keys are random, see
 * stored-files.ts) and it is only ever shown back as text or in a
 * Content-Disposition header. What is kept is its last path segment, with
 * control characters, path separators and characters that break headers or
 * markup removed, trimmed to a sensible length. Null when nothing usable
 * remains.
 */
export function sanitizeOriginalName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  // Last segment of either separator style: "../../etc/passwd" → "passwd",
  // "C:\\Users\\x\\cv.pdf" → "cv.pdf".
  const lastSegment = name.split(/[\\/]/).pop() ?? "";
  const cleaned = lastSegment
    .normalize("NFC")
    // Control characters (incl. NUL, CR, LF) and bidi overrides.
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    // Characters that break headers, markup or shells.
    .replace(/["<>|*?:`$\\;]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    // No leading dots ("..", ".htaccess").
    .replace(/^\.+/, "")
    .slice(0, 120)
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * A Content-Disposition value that is safe whatever the name contains: an
 * ASCII fallback plus the RFC 5987 UTF-8 form.
 */
export function contentDisposition(
  disposition: "inline" | "attachment",
  name: string | null,
  fallbackName: string
): string {
  const original = sanitizeOriginalName(name);
  const extension = fallbackName.split(".").pop()!;
  const safe = original ? `${original.replace(/\.[^.]*$/, "")}.${extension}` : fallbackName;
  const asciiName = safe.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
