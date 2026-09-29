import { ZodError } from "zod";
import { safeClientError } from "@/lib/security/safe-errors";

/**
 * The message a profile action returns for a failure. A validation failure
 * becomes its first issue's sentence ("End date cannot be before the start
 * date") — a ZodError's own `message` is a JSON dump of every issue, which is
 * what students used to see in the toast.
 */
export function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ZodError && error.issues.length === 0) return fallback;
  return safeClientError(error).message;
}
