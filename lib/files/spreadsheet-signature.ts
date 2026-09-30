import { inflateRawSync } from "node:zlib";
import * as XLSX from "xlsx";

/** Validate the ZIP directory and each bounded entry, not embedded strings. */
export function isXlsx(bytes: Uint8Array): boolean {
  try {
    const b = Buffer.from(bytes);
    let end = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (b.readUInt32LE(i) === 0x06054b50 && i + 22 + b.readUInt16LE(i + 20) === b.length) { end = i; break; }
    }
    if (end < 0 || b.readUInt16LE(end + 4) || b.readUInt16LE(end + 6)) return false;
    const count = b.readUInt16LE(end + 10);
    if (!count || count > 512 || b.readUInt16LE(end + 8) !== count) return false;
    const directoryEnd = b.readUInt32LE(end + 16) + b.readUInt32LE(end + 12);
    if (directoryEnd !== end) return false;
    let offset = b.readUInt32LE(end + 16), expanded = 0;
    const names = new Set<string>();
    let contentTypes = "", workbook = "";
    for (let i = 0; i < count; i++) {
      if (offset + 46 > end || b.readUInt32LE(offset) !== 0x02014b50) return false;
      const flags = b.readUInt16LE(offset + 8), method = b.readUInt16LE(offset + 10);
      const compressed = b.readUInt32LE(offset + 20), size = b.readUInt32LE(offset + 24);
      const nameSize = b.readUInt16LE(offset + 28), extra = b.readUInt16LE(offset + 30), comment = b.readUInt16LE(offset + 32);
      const local = b.readUInt32LE(offset + 42);
      const name = b.subarray(offset + 46, offset + 46 + nameSize).toString("utf8");
      if (flags & 1 || ![0, 8].includes(method) || names.has(name) || !name || name.startsWith("/") || name.includes("..") || /[\\\x00-\x1f]/.test(name)) return false;
      if (/vbaProject|embeddings\/|activeX\/|externalLinks\//i.test(name)) return false;
      // Only OOXML workbook members, never a second arbitrary archive payload.
      if (!/^(\[Content_Types\]\.xml|_rels\/[^/]*\.rels|docProps\/[^/]+\.xml|xl\/(?:[\w.-]+\/)*[\w.-]+\.(?:xml|rels))$/.test(name)) return false;
      names.add(name);
      expanded += size;
      if (size > 10 * 1024 * 1024 || expanded > 25 * 1024 * 1024) return false;
      if (local + 30 > b.readUInt32LE(end + 16) || b.readUInt32LE(local) !== 0x04034b50 || b.readUInt16LE(local + 8) !== method) return false;
      const localNameSize = b.readUInt16LE(local + 26);
      if (b.subarray(local + 30, local + 30 + localNameSize).toString("utf8") !== name) return false;
      const start = local + 30 + localNameSize + b.readUInt16LE(local + 28);
      if (start + compressed > b.readUInt32LE(end + 16)) return false;
      const payload = b.subarray(start, start + compressed);
      const data = method === 8 ? inflateRawSync(payload, { maxOutputLength: Math.max(1, size) }) : payload;
      if (data.length !== size) return false;
      if (name === "[Content_Types].xml") contentTypes = data.toString("utf8");
      if (name === "xl/workbook.xml") workbook = data.toString("utf8");
      offset += 46 + nameSize + extra + comment;
    }
    return offset === end && /spreadsheetml\.sheet\.main\+xml/.test(contentTypes) && /<(?:\w+:)?workbook\b/.test(workbook)
      && !/<!DOCTYPE|<!ENTITY/i.test(contentTypes + workbook);
  } catch { return false; }
}

/** Parse an OLE directory and require a real BIFF workbook stream. */
export function isXls(bytes: Uint8Array): boolean {
  try {
    const b = Buffer.from(bytes);
    if (b.length < 512 || b.readUInt16LE(28) !== 0xfffe || ![9, 12].includes(b.readUInt16LE(30))) return false;
    // CFB is bundled by the existing spreadsheet parser; contain its untyped API.
    const cfb = XLSX.CFB as { read(data: Buffer, options: { type: "buffer" }): { FileIndex: Array<{ name: string; type: number; content: Uint8Array }> } };
    const entries = cfb.read(b, { type: "buffer" }).FileIndex;
    if (entries.length > 512 || entries.some(e => /VBA|_VBA_PROJECT|Macros/i.test(e.name))) return false;
    const stream = entries.find(e => e.type === 2 && /^(Workbook|Book)$/.test(e.name))?.content;
    if (!stream || stream.length < 8 || stream.length > 10 * 1024 * 1024) return false;
    const book = Buffer.from(stream);
    return [0x0809, 0x0409, 0x0209, 0x0009].includes(book.readUInt16LE(0)) && book.readUInt16LE(2) >= 4;
  } catch { return false; }
}
