import { describe, expect, it, vi } from "vitest";
import type { User } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { dashboardDestination } from "../domain/dashboard-destination";

function user(role: User["role"]): User {
  return { id: "u1", role } as User;
}

describe("dashboardDestination", () => {
  it("sends each active account to its own role's dashboard", () => {
    expect(dashboardDestination({ state: "active", user: user("STUDENT") })).toEqual({
      signedIn: true,
      href: "/student-dashboard",
    });
    expect(dashboardDestination({ state: "active", user: user("DEPT_ADMIN") })).toEqual({
      signedIn: true,
      href: "/admin-dashboard",
    });
    expect(dashboardDestination({ state: "active", user: user("SUPER_ADMIN") })).toEqual({
      signedIn: true,
      href: "/super-admin-dashboard",
    });
  });

  it("never sends an unusable account to a dashboard", () => {
    for (const account of [
      { state: "disabled", user: user("SUPER_ADMIN") },
      { state: "identity-conflict" },
      { state: "email-unverified" },
    ] as const) {
      expect(dashboardDestination(account), account.state).toEqual({
        signedIn: true,
        href: "/account-unavailable",
      });
    }
  });

  it("offers sign-in when there is no session or no resolvable account", () => {
    expect(dashboardDestination({ state: "signed-out" })).toEqual({ signedIn: false, href: "/sign-in" });
    expect(dashboardDestination({ state: "unavailable" })).toEqual({ signedIn: false, href: "/sign-in" });
  });
});
