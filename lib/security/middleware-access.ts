/** Only signed Clerk session claims are accepted; request headers and query
 * parameters never supply a role. Database authorization remains required in
 * every server action and page loader, including after a role change. */
export type SessionRole = "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN";

export function roleFromSessionClaims(claims: unknown): SessionRole | null {
  if (!claims || typeof claims !== "object" || Array.isArray(claims)) return null;
  const metadata = (claims as Record<string, unknown>).publicMetadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const { role } = metadata as Record<string, unknown>;
  if (role === "STUDENT" || role === "DEPT_ADMIN" || role === "SUPER_ADMIN") return role;
  return null;
}

export function roleMayAccessRoute(
  role: SessionRole,
  route: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN" | "OTHER"
): boolean {
  return route === "OTHER" || role === route;
}

/** Clerk leaves `publicMetadata` out of the session token unless the token is
 * customised (docs/setup/CLERK_SETUP.md §6). When the claim is absent entirely, read the
 * same server-set `publicMetadata` from Clerk's Backend API instead. A claim
 * that is present but has no or an unknown role is not retried. */
export async function resolveSessionRole(
  claims: unknown,
  loadPublicMetadata: () => Promise<unknown>
): Promise<SessionRole | null> {
  const role = roleFromSessionClaims(claims);
  if (role) return role;
  const hasMetadataClaim = !!claims && typeof claims === "object"
    && !Array.isArray(claims) && "publicMetadata" in claims;
  if (hasMetadataClaim) return null;
  try {
    return roleFromSessionClaims({ publicMetadata: await loadPublicMetadata() });
  } catch {
    return null;
  }
}

export function accessDecisionForRole(
  userId: string | null,
  role: SessionRole | null,
  route: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN" | "OTHER"
): "ALLOW" | "DENY" | "SIGN_IN" {
  if (!userId) return "SIGN_IN";
  if (!role || !roleMayAccessRoute(role, route)) return "DENY";
  return "ALLOW";
}

export function protectedAccessDecision(
  userId: string | null,
  claims: unknown,
  route: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN" | "OTHER"
): "ALLOW" | "DENY" | "SIGN_IN" {
  return accessDecisionForRole(userId, roleFromSessionClaims(claims), route);
}
