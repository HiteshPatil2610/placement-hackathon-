import { describe, it, expect, vi, afterEach } from "vitest";

/**
 * Demo mode (lib/demo-mode.ts) swaps Clerk for a cookie naming a seeded demo
 * account. It must never be switchable on in a production build, and the
 * cookie must never be able to name a real (non-demo) identity.
 */

const cookieValue = { current: undefined as string | undefined };
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => (cookieValue.current ? { value: cookieValue.current } : undefined) })),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: "user_clerk_real" })) }));

import { isDemoMode } from "../demo-mode";
import { getSessionIdentityId } from "../session";

afterEach(() => {
  vi.unstubAllEnvs();
  cookieValue.current = undefined;
});

describe("demo mode", () => {
  it("is off unless DEMO_MODE=true", () => {
    vi.stubEnv("DEMO_MODE", "");
    expect(isDemoMode()).toBe(false);
  });

  it("refuses to switch on in a production build", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(isDemoMode()).toBe(false);
  });

  it("reads the session from the demo cookie, accepting only demo identities", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NODE_ENV", "development");
    cookieValue.current = "demo_student_comp_1";
    expect(await getSessionIdentityId()).toBe("demo_student_comp_1");
    cookieValue.current = "user_clerk_real";
    expect(await getSessionIdentityId()).toBeNull();
  });

  it("uses Clerk outside demo mode, ignoring any demo cookie", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    cookieValue.current = "demo_superadmin_1";
    expect(await getSessionIdentityId()).toBe("user_clerk_real");
  });
});
