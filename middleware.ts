import { clerkClient, clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { accessDecisionForRole, resolveSessionRole } from "@/lib/security/middleware-access";
import {
  CSP_REPORT_GROUP,
  CSP_REPORT_PATH,
  blobPublicHostFromEnv,
  contentSecurityPolicy,
  fullCspHeaderName,
  generateNonce,
} from "@/lib/security/headers";

// Define route matchers for each role group
// The invitation page is public: an invited admin has no account until they
// finish Clerk's sign-up there. Webhooks are public too: Clerk's servers call
// them with no session, and the route verifies Clerk's signature itself —
// without this every webhook call was redirected to /sign-in. The CSP report
// collector is public because browsers post reports without credentials.
const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/privacy",
  "/terms",
  "/accept-invitation(.*)",
  "/api/webhooks(.*)",
  CSP_REPORT_PATH,
  "/api/internal/files/cleanup",
  "/api/internal/bans/reconcile",
  "/api/cron/package-policy",
]);
const isStudentRoute = createRouteMatcher(["/student-dashboard(.*)"]);
const isAdminRoute = createRouteMatcher(["/admin-dashboard(.*)"]);
const isSuperAdminRoute = createRouteMatcher(["/super-admin-dashboard(.*)"]);

/**
 * The per-request content policy (SEC-006). A fresh nonce for every request:
 * passed to Next.js (which reads it from the request's CSP header and stamps
 * its scripts) and to Clerk (`x-nonce`, read by `<ClerkProvider dynamic>`),
 * and sent to the browser as Report-Only by default. Set CSP_ENFORCE=true
 * only after reviewing signed-in staging reports. See lib/security/headers.ts.
 */
function contentSecurityPolicyFor(req: NextRequest) {
  const nonce = generateNonce();
  const reportUri = new URL(CSP_REPORT_PATH, req.nextUrl.origin).toString();
  const policy = contentSecurityPolicy({
    nonce,
    clerkPublishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    blobHost: blobPublicHostFromEnv(process.env),
    isProduction: process.env.NODE_ENV === "production",
    reportUri,
  });
  const policyHeader = fullCspHeaderName(process.env.CSP_ENFORCE === "true");

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js reads the request CSP to stamp its scripts with this nonce.
  // Remove the other mode so a client-supplied header cannot be forwarded.
  requestHeaders.delete("content-security-policy");
  requestHeaders.delete("content-security-policy-report-only");
  requestHeaders.set(policyHeader, policy);

  return {
    /** Continue to the page, carrying the nonce to Next.js and Clerk. */
    next: () => NextResponse.next({ request: { headers: requestHeaders } }),
    /** Put the policy on whatever response goes back, redirects included. */
    apply: (response: NextResponse) => {
      response.headers.set(policyHeader, policy);
      if (policyHeader === "Content-Security-Policy") {
        response.headers.delete("Content-Security-Policy-Report-Only");
      }
      response.headers.set("Reporting-Endpoints", `${CSP_REPORT_GROUP}="${reportUri}"`);
      return response;
    },
  };
}

export default clerkMiddleware(async (auth, req) => {
  const csp = contentSecurityPolicyFor(req);
  if (isPublicRoute(req)) return csp.apply(csp.next());
  let userId: string | null;
  let sessionClaims: unknown;
  try {
    ({ userId, sessionClaims } = await auth());
  } catch {
    return csp.apply(NextResponse.json({ error: "Access denied" }, { status: 403 }));
  }

  const route = isStudentRoute(req) ? "STUDENT"
    : isAdminRoute(req) ? "DEPT_ADMIN"
    : isSuperAdminRoute(req) ? "SUPER_ADMIN" : "OTHER";
  const signedInId = userId;
  const role = signedInId
    ? await resolveSessionRole(sessionClaims, async () =>
        (await (await clerkClient()).users.getUser(signedInId)).publicMetadata)
    : null;
  const decision = accessDecisionForRole(userId, role, route);
  if (decision === "SIGN_IN") {
    const signInUrl = new URL("/sign-in", req.url);
    signInUrl.searchParams.set("redirect_url", req.url);
    return csp.apply(NextResponse.redirect(signInUrl));
  }

  // Signed role claims are a fast gate; server actions and page loaders still
  // check the current database role and department on each protected request.
  if (decision === "DENY") {
    return csp.apply(NextResponse.json({ error: "Access denied" }, { status: 403 }));
  }

  // Allow access if all checks pass
  return csp.apply(csp.next());
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|webm)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
