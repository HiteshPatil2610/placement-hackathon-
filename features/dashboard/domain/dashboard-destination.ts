import type { AccountResolution } from "@/lib/auth";
import { ACCOUNT_UNAVAILABLE_PATH } from "@/features/admin-accounts/domain/access-state";

/** Each role's home. Middleware and the layouts enforce the same split. */
export const ROLE_DASHBOARD = {
  STUDENT: "/student-dashboard",
  DEPT_ADMIN: "/admin-dashboard",
  SUPER_ADMIN: "/super-admin-dashboard",
} as const;

export interface DashboardDestination {
  /** Whether the visitor has a Clerk session at all. */
  signedIn: boolean;
  /** Where "Go to dashboard" leads. */
  href: string;
}

/**
 * Where the landing page's "Go to dashboard" sends this visitor.
 *
 * Decided from the CampusHire account the Clerk identity is bound to — the
 * stored role — never from Clerk's session metadata, which can lag behind or
 * be missing and used to send every admin to the student dashboard. A
 * signed-in identity with no usable account (deactivated, refused as an
 * identity conflict, or with an unverified email) is sent to the page that
 * explains it, not to any dashboard.
 */
export function dashboardDestination(account: AccountResolution): DashboardDestination {
  switch (account.state) {
    case "active":
      return { signedIn: true, href: ROLE_DASHBOARD[account.user.role] };
    case "disabled":
    case "identity-conflict":
    case "email-unverified":
      return { signedIn: true, href: ACCOUNT_UNAVAILABLE_PATH };
    default:
      // Signed out, or the account could not be resolved: offer sign-in.
      return { signedIn: false, href: "/sign-in" };
  }
}
