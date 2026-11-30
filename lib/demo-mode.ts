/**
 * Demo mode: the whole app runs on a local dummy database with a dummy
 * sign-in, and Clerk is not contacted at all. Set `DEMO_MODE=true` (server)
 * and `NEXT_PUBLIC_DEMO_MODE=true` (browser) — `npm run demo` sets both.
 *
 * Off by default, and refused in a production build, so a deployed site can
 * never be opened with a demo cookie.
 */
export const DEMO_SESSION_COOKIE = "campushire_demo_session";

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true" && process.env.NODE_ENV !== "production";
}

/** For client components: inlined at build time by Next.js. */
export const IS_DEMO_CLIENT =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" && process.env.NODE_ENV !== "production";
