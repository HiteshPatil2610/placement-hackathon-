import { logSafeError } from "@/lib/security/safe-errors";
import { z } from "zod";

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),

  // Clerk Authentication
  // Required unless DEMO_MODE=true (checked below): demo mode never calls Clerk.
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  DEMO_MODE: z.enum(["true", "false"]).optional(),
  CLERK_WEBHOOK_SECRET: z.string().min(1).optional(), // Optional for local dev
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: z.string().default("/sign-in"),
  NEXT_PUBLIC_CLERK_SIGN_UP_URL: z.string().default("/sign-up"),
  NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL: z.string().default("/"),
  NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL: z.string().default("/"),

  // Where the app is reachable, for links CampusHire asks Clerk to send
  // (an admin invitation). Optional: without it Clerk uses its own default
  // redirect, which still works.
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),

  // Who a removed admin can write to about it, shown on the Access Revoked
  // page. Optional: without it the page points them to the placement office.
  SUPPORT_CONTACT_EMAIL: z.string().email().optional(),
  // Addresses opened as SUPER_ADMIN on first sign-up (comma-separated).
  // See features/admin-accounts/domain/super-admin-allowlist.ts.
  SUPER_ADMIN_EMAILS: z.string().optional(),

  // Vercel Blob Storage
  BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(), // Optional for local dev without Blob
  // Private files (SEC-003): a separate PRIVATE store's token, when the main
  // store is public-only. Unset → private blobs go to the main store.
  BLOB_PRIVATE_READ_WRITE_TOKEN: z.string().min(1).optional(),
  // On Vercel, store ids authenticate with the deployment's OIDC token instead.
  BLOB_PUBLIC_STORE_ID: z.string().min(1).optional(),
  BLOB_PRIVATE_STORE_ID: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(32).optional(),

  // Node environment
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
}).superRefine((value, ctx) => {
  const demo = value.DEMO_MODE === "true" && value.NODE_ENV !== "production";
  if (demo) return;
  for (const key of ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"] as const) {
    if (!value[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "Required" });
  }
});

// Parse and validate environment variables at module load
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  logSafeError("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
