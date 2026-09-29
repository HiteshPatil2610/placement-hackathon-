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

export function protectedAccessDecision(
  userId: string | null,
  claims: unknown,
  route: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN" | "OTHER"
): "ALLOW" | "DENY" | "SIGN_IN" {
  if (!userId) return "SIGN_IN";
  const role = roleFromSessionClaims(claims);
  if (!role || !roleMayAccessRoute(role, route)) return "DENY";
  return "ALLOW";
}
