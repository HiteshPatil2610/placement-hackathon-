/**
 * The reference a record stores for a private file: `/api/files/<id>`, the
 * route that authorizes every read (SEC-003). Not a credential — holding it
 * grants nothing. Pure, so schemas and client components can use it.
 */

const FILE_REF = /^\/api\/files\/([a-z0-9]{20,40})$/;

export function fileRef(id: string): string {
  return `/api/files/${id}`;
}

/** The file id a stored reference names, or null for anything else. */
export function parseFileRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return FILE_REF.exec(value)?.[1] ?? null;
}

export function isFileRef(value: unknown): boolean {
  return parseFileRef(value) !== null;
}
