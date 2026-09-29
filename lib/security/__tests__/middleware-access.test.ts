import { describe, expect, it } from "vitest";
import { protectedAccessDecision, roleFromSessionClaims, roleMayAccessRoute } from "../middleware-access";

describe("middleware role policy", () => {
  it("denies a missing role or metadata", () => {
    expect(roleFromSessionClaims({})).toBeNull();
    expect(roleFromSessionClaims({ publicMetadata: {} })).toBeNull();
    expect(roleFromSessionClaims(null)).toBeNull();
    expect(protectedAccessDecision("user-1", {}, "OTHER")).toBe("DENY");
    expect(protectedAccessDecision("user-1", { publicMetadata: {} }, "DEPT_ADMIN")).toBe("DENY");
  });

  it("denies malformed sessions and unexpected roles", () => {
    expect(roleFromSessionClaims("STUDENT")).toBeNull();
    expect(roleFromSessionClaims({ publicMetadata: [] })).toBeNull();
    expect(roleFromSessionClaims({ publicMetadata: { role: "OWNER" } })).toBeNull();
    expect(roleFromSessionClaims({ publicMetadata: { role: { name: "STUDENT" } } })).toBeNull();
    expect(protectedAccessDecision("user-1", { publicMetadata: { role: "OWNER" } }, "OTHER")).toBe("DENY");
  });

  it("ignores tampered request-provided fields", () => {
    expect(roleFromSessionClaims({ role: "SUPER_ADMIN", publicMetadata: { role: "STUDENT" } })).toBe("STUDENT");
    expect(roleFromSessionClaims({ role: "SUPER_ADMIN" })).toBeNull();
    expect(protectedAccessDecision("user-1", { role: "SUPER_ADMIN" }, "SUPER_ADMIN")).toBe("DENY");
  });

  it("denies a stale role claim for a route requiring a different role", () => {
    const staleRole = roleFromSessionClaims({ publicMetadata: { role: "STUDENT" } });
    expect(staleRole).toBe("STUDENT");
    expect(roleMayAccessRoute(staleRole!, "DEPT_ADMIN")).toBe(false);
    expect(protectedAccessDecision("user-1", { publicMetadata: { role: "STUDENT" } }, "DEPT_ADMIN")).toBe("DENY");
  });

  it("allows a valid role only on its dashboard", () => {
    for (const role of ["STUDENT", "DEPT_ADMIN", "SUPER_ADMIN"] as const) {
      expect(roleFromSessionClaims({ publicMetadata: { role } })).toBe(role);
      expect(roleMayAccessRoute(role, role)).toBe(true);
      expect(roleMayAccessRoute(role, "OTHER")).toBe(true);
      expect(protectedAccessDecision("user-1", { publicMetadata: { role } }, role)).toBe("ALLOW");
    }
    expect(roleMayAccessRoute("DEPT_ADMIN", "SUPER_ADMIN")).toBe(false);
    expect(protectedAccessDecision(null, null, "OTHER")).toBe("SIGN_IN");
  });
});
