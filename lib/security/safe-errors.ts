import { ZodError } from "zod";

export type SafeErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_AUTHORIZED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type SafeClientError = { code: SafeErrorCode; message: string };

const MESSAGES: Record<SafeErrorCode, string> = {
  VALIDATION_ERROR: "Please check the submitted information.",
  NOT_AUTHORIZED: "You are not authorized to perform this action.",
  NOT_FOUND: "The requested item was not found.",
  CONFLICT: "The requested change conflicts with an existing record.",
  RATE_LIMITED: "Too many requests. Please try again later.",
  INTERNAL_ERROR: "Something went wrong. Please try again.",
};

const SAFE_FILE_MESSAGES = new Set([
  "The file is empty.",
  "The file must be smaller than 2MB.",
  "The file must be smaller than 5MB.",
  "Upload a JPEG, PNG or WEBP file.",
  "Upload a PDF, JPEG, PNG or WEBP file.",
  "Upload a XLSX, XLS or CSV file.",
  "That file was not uploaded here. Please attach it again.",
  "That upload expired. Please attach it again.",
]);

/** Only explicitly constructed public errors may carry a custom client message. */
export class PublicError extends Error {
  constructor(readonly code: SafeErrorCode, message = MESSAGES[code]) {
    super(message);
    this.name = "PublicError";
  }
}

function errorName(error: unknown): string {
  if (!(error instanceof Error)) return "UnknownError";
  return error.name === "Error" ? error.constructor.name : error.name;
}

function knownCode(error: unknown): SafeErrorCode {
  if (error instanceof PublicError) return error.code;
  if (error instanceof ZodError) return "VALIDATION_ERROR";
  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "P2002") return "CONFLICT";
    if (error.code === "P2025") return "NOT_FOUND";
  }
  switch (errorName(error)) {
    case "AuthenticationError":
    case "AuthorizationError":
    case "AccountDisabledError":
    case "IdentityConflictError":
      return "NOT_AUTHORIZED";
    case "RateLimitError":
      return "RATE_LIMITED";
    case "FileRejectedError":
      return "VALIDATION_ERROR";
    default:
      return "INTERNAL_ERROR";
  }
}

/** Never copy an unknown exception's message, stack, Prisma metadata or cause to a client. */
export function safeClientError(error: unknown): SafeClientError {
  const code = knownCode(error);
  const message = error instanceof PublicError ? error.message
    : errorName(error) === "FileRejectedError" && error instanceof Error && SAFE_FILE_MESSAGES.has(error.message)
      ? error.message : MESSAGES[code];
  return { code, message };
}

export function safeActionFailure(error: unknown): { success: false; error: string; code: SafeErrorCode } {
  const safe = safeClientError(error);
  return { success: false, error: safe.message, code: safe.code };
}

/** Legacy dispatch rows may contain pre-fix exception text. Never return it. */
export function safePersistedErrorCode(value: string | null): SafeErrorCode | null {
  if (value === null) return null;
  return Object.prototype.hasOwnProperty.call(MESSAGES, value) ? value as SafeErrorCode : "INTERNAL_ERROR";
}

/** Diagnostic data is intentionally low cardinality and contains no exception text. */
export function safeDiagnostic(error: unknown): { kind: string; code: SafeErrorCode } {
  const name = errorName(error);
  const kind = /^(PrismaClient|ZodError|AuthenticationError|AuthorizationError|RateLimitError|FileRejectedError|PublicError)/.test(name)
    ? name.replace(/[^A-Za-z]/g, "").slice(0, 48)
    : "UnexpectedError";
  return { kind, code: knownCode(error) };
}

/** Logs may be exported to providers, so never send raw exceptions or request data. */
export function logSafeError(context: unknown, error?: unknown, ..._ignored: unknown[]): void {
  const label = typeof context === "string" && /^[A-Za-z .:_-]{1,80}$/.test(context)
    ? context
    : "Operation failed";
  console.error(label, safeDiagnostic(error));
}
