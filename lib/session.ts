import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { DEMO_SESSION_COOKIE, isDemoMode } from "./demo-mode";

/**
 * The signed-in identity's id — Clerk's user id normally, or the demo
 * account's id in demo mode (stored in `User.clerkId` either way, so every
 * lookup after this is the same). The one place the app asks "who is signed
 * in"; nothing else calls Clerk's `auth()` for that.
 */
export async function getSessionIdentityId(): Promise<string | null> {
  if (isDemoMode()) {
    const value = (await cookies()).get(DEMO_SESSION_COOKIE)?.value ?? null;
    // Demo identities are always prefixed, so a demo cookie can never name a
    // real Clerk account.
    return value && value.startsWith("demo_") ? value : null;
  }
  const { userId } = await auth();
  return userId;
}
