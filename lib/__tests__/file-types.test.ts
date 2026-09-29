import { describe, it, expect } from "vitest";
import XLSX from "xlsx";
import { detectFileType, requestTooLarge, verifyUpload, UPLOAD_RULES } from "@/lib/files/file-types";
import { contentDisposition, sanitizeOriginalName } from "@/lib/files/file-name";

/**
 * SEC-007 — a file is what its bytes are, never what its name or the
 * browser's Content-Type claims. Only PDF, JPEG, PNG, WebP (documents,
 * photos, attachments, logos) and XLSX/XLS/CSV (roster import) are accepted.
 */

const bytes = (...parts: Array<number[] | string>) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)));

export const SAMPLES = {
  pdf: bytes("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  jpeg: bytes([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], "JFIF", [0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]),
  png: bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], "IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]),
  webp: bytes("RIFF", [0x1a, 0, 0, 0], "WEBPVP8 ", [0, 0, 0, 0]),
  html: bytes("<!DOCTYPE html><html><body><script>fetch('/api/x?c='+document.cookie)</script></body></html>"),
  svg: bytes('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>'),
  js: bytes("alert(document.domain);"),
  exe: bytes("MZ", [0x90, 0, 3, 0, 0, 0, 4, 0], "This program cannot be run in DOS mode"),
  zip: bytes([0x50, 0x4b, 0x03, 0x04, 20, 0, 0, 0], "evil.sh", [0, 0, 0, 0]),
  // HTML first, a PDF header later: a polyglot browsers may sniff as HTML.
  polyglot: bytes("<html><script>alert(1)</script>%PDF-1.4\n"),
  csv: bytes("MIS NO.,NAME,EMAIL\nMIS1,Asha Rao,asha@college.edu\n"),
};

function xlsxBytes(): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["MIS NO.", "NAME"], ["MIS1", "Asha"]]), "Sheet1");
  return new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer);
}
function xlsBytes(): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["MIS NO.", "NAME"], ["MIS1", "Asha"]]), "Sheet1");
  return new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "biff8" }) as Buffer);
}

describe("detectFileType — from the bytes only", () => {
  it("recognises every allowed format", () => {
    expect(detectFileType(SAMPLES.pdf)).toBe("pdf");
    expect(detectFileType(SAMPLES.jpeg)).toBe("jpeg");
    expect(detectFileType(SAMPLES.png)).toBe("png");
    expect(detectFileType(SAMPLES.webp)).toBe("webp");
    expect(detectFileType(xlsxBytes())).toBe("xlsx");
    expect(detectFileType(xlsBytes())).toBe("xls");
    expect(detectFileType(SAMPLES.csv)).toBe("csv");
  });

  it("recognises nothing dangerous or unexpected", () => {
    for (const name of ["html", "svg", "js", "exe", "zip", "polyglot"] as const) {
      expect(detectFileType(SAMPLES[name]), name).toBeNull();
    }
  });
  it("rejects an arbitrary ZIP carrying workbook names as text", () => {
    const forged = bytes([0x50, 0x4b, 0x03, 0x04], "[Content_Types].xml xl/workbook.xml spreadsheetml.sheet.main+xml");
    expect(detectFileType(forged)).toBeNull();
  });
  it("rejects an OLE header with a fake Workbook string", () => {
    const forged = bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], "Workbook");
    expect(detectFileType(forged)).toBeNull();
  });

  it("does not accept a PDF header that is not at byte 0", () => {
    expect(detectFileType(bytes("   %PDF-1.4"))).toBeNull();
  });

  it("refuses a PNG signature without its IHDR chunk", () => {
    expect(detectFileType(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "junk"))).toBeNull();
  });

  it("CSV must be text with fields — not binary, not markup", () => {
    expect(detectFileType(bytes("just one line without separators"))).toBeNull();
    expect(detectFileType(bytes("a,b\n", [0], "c,d"))).toBeNull();
    expect(detectFileType(bytes("<html>,<body>\n"))).toBeNull();
    expect(detectFileType(bytes([0xef, 0xbb, 0xbf], "MIS,NAME\n1,A\n"))).toBe("csv"); // BOM allowed
    expect(detectFileType(new Uint8Array([0xc3, 0x28, 0x2c, 0x61]))).toBeNull(); // invalid UTF-8
  });
});

describe("verifyUpload — per slot", () => {
  it("a valid file with the WRONG extension is judged by its bytes (and stored with the right one)", () => {
    // The route never passes a name to verifyUpload: the extension it stores
    // comes from here.
    const verdict = verifyUpload("STUDENT_DOCUMENT", SAMPLES.png);
    expect(verdict).toMatchObject({ ok: true, type: "png", mimeType: "image/png", extension: "png" });
  });

  it("malicious HTML renamed .pdf (or declared application/pdf) is refused", () => {
    expect(verifyUpload("STUDENT_DOCUMENT", SAMPLES.html)).toMatchObject({ ok: false, reason: "NOT_ALLOWED" });
  });

  it("SVG is refused everywhere, including logos", () => {
    for (const slot of Object.keys(UPLOAD_RULES) as Array<keyof typeof UPLOAD_RULES>) {
      expect(verifyUpload(slot, SAMPLES.svg).ok, slot).toBe(false);
    }
  });

  it("each slot accepts only its own formats", () => {
    expect(verifyUpload("PROFILE_PHOTO", SAMPLES.pdf).ok).toBe(false);
    expect(verifyUpload("COMPANY_LOGO", SAMPLES.pdf).ok).toBe(false);
    expect(verifyUpload("ROSTER_IMPORT", SAMPLES.pdf).ok).toBe(false);
    expect(verifyUpload("STUDENT_DOCUMENT", xlsxBytes()).ok).toBe(false);
    expect(verifyUpload("STUDENT_DOCUMENT", SAMPLES.csv).ok).toBe(false);
    expect(verifyUpload("ROSTER_IMPORT", xlsxBytes()).ok).toBe(true);
  });

  it("refuses an oversized file before looking at its type", () => {
    const big = new Uint8Array(UPLOAD_RULES.COMPANY_LOGO.maxBytes + 1);
    big.set(SAMPLES.png);
    expect(verifyUpload("COMPANY_LOGO", big)).toMatchObject({ ok: false, reason: "TOO_LARGE" });
    const photo = new Uint8Array(UPLOAD_RULES.PROFILE_PHOTO.maxBytes);
    photo.set(SAMPLES.png);
    expect(verifyUpload("PROFILE_PHOTO", photo).ok).toBe(true);
  });

  it("refuses an empty file", () => {
    expect(verifyUpload("STUDENT_DOCUMENT", new Uint8Array())).toMatchObject({ ok: false, reason: "EMPTY" });
  });

  it("never echoes the uploader's claims in its message", () => {
    const verdict = verifyUpload("STUDENT_DOCUMENT", SAMPLES.html);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.message).toBe("Upload a PDF, JPEG, PNG or WEBP file.");
  });

  it("refuses an oversized request by its declared length, before reading it", () => {
    expect(requestTooLarge(String(20 * 1024 * 1024), "STUDENT_DOCUMENT")).toBe(true);
    expect(requestTooLarge(String(1024), "STUDENT_DOCUMENT")).toBe(false);
    expect(requestTooLarge(null, "STUDENT_DOCUMENT")).toBe(false);
  });
});

describe("original file names — display only, never a path", () => {
  it("keeps only the last path segment", () => {
    expect(sanitizeOriginalName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeOriginalName("..\\..\\windows\\system32\\cmd.exe")).toBe("cmd.exe");
    expect(sanitizeOriginalName("/absolute/path/marksheet.pdf")).toBe("marksheet.pdf");
    expect(sanitizeOriginalName("C:\\Users\\asha\\cv.pdf")).toBe("cv.pdf");
  });

  it("removes control characters, bidi overrides and header/markup characters", () => {
    expect(sanitizeOriginalName("mark\u0000sheet\r\n.pdf")).toBe("marksheet.pdf");
    expect(sanitizeOriginalName("invoice\u202Efdp.exe")).toBe("invoicefdp.exe");
    expect(sanitizeOriginalName('a"<script>b.pdf')).toBe("ascriptb.pdf");
  });

  it("drops leading dots and empty results", () => {
    expect(sanitizeOriginalName("..")).toBeNull();
    expect(sanitizeOriginalName(".htaccess")).toBe("htaccess");
    expect(sanitizeOriginalName("")).toBeNull();
    expect(sanitizeOriginalName(undefined)).toBeNull();
    expect(sanitizeOriginalName("../")).toBeNull();
  });

  it("caps the length", () => {
    expect(sanitizeOriginalName("a".repeat(500) + ".pdf")!.length).toBeLessThanOrEqual(120);
  });

  it("builds a Content-Disposition that cannot be broken out of", () => {
    const header = contentDisposition("inline", 'x"; filename="evil.html\r\nSet-Cookie: a=b', "file.pdf");
    expect(header).not.toMatch(/[\r\n]/);
    expect(header.startsWith('inline; filename="')).toBe(true);
    expect(header.match(/"/g)).toHaveLength(2);
    expect(contentDisposition("inline", null, "file.pdf")).toContain('filename="file.pdf"');
    expect(contentDisposition("inline", "मार्कशीट.pdf", "file.pdf")).toContain("filename*=UTF-8''");
  });
});
