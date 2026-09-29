import { describe, expect, it } from "vitest";
import { vi } from "vitest";
import { protectedAccessDecision, resolveSessionRole, roleFromSessionClaims, roleMayAccessRoute } from "../middleware-access";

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

  describe("resolveSessionRole", () => {
    it("uses the signed claim without calling Clerk", async () => {
      const load = vi.fn();
      await expect(resolveSessionRole({ publicMetadata: { role: "STUDENT" } }, load)).resolves.toBe("STUDENT");
      expect(load).not.toHaveBeenCalled();
    });

    it("falls back to Clerk's server-set metadata when the token omits publicMetadata", async () => {
      await expect(resolveSessionRole({ sub: "user-1" }, async () => ({ role: "STUDENT" }))).resolves.toBe("STUDENT");
    });

    it("never takes a role from a top-level tampered claim", async () => {
      await expect(resolveSessionRole({ role: "SUPER_ADMIN" }, async () => ({ role: "STUDENT" }))).resolves.toBe("STUDENT");
      await expect(resolveSessionRole({ role: "SUPER_ADMIN" }, async () => ({}))).resolves.toBeNull();
    });

    it("does not retry when the claim is present but has no valid role", async () => {
      const load = vi.fn(async () => ({ role: "STUDENT" }));
      await expect(resolveSessionRole({ publicMetadata: {} }, load)).resolves.toBeNull();
      await expect(resolveSessionRole({ publicMetadata: { role: "OWNER" } }, load)).resolves.toBeNull();
      expect(load).not.toHaveBeenCalled();
    });

    it("denies when the Clerk lookup fails or returns an unknown role", async () => {
      await expect(resolveSessionRole({}, async () => { throw new Error("network"); })).resolves.toBeNull();
      await expect(resolveSessionRole({}, async () => ({ role: "OWNER" }))).resolves.toBeNull();
    });
  });
});
