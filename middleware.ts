import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import {
  CSP_REPORT_GROUP,
  CSP_REPORT_PATH,
  blobPublicHost,
  contentSecurityPolicy,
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
  "/accept-invitation(.*)",
  "/api/webhooks(.*)",
  CSP_REPORT_PATH,
  "/api/internal/files/cleanup",
]);
const isStudentRoute = createRouteMatcher(["/student-dashboard(.*)"]);
const isAdminRoute = createRouteMatcher(["/admin-dashboard(.*)"]);
const isSuperAdminRoute = createRouteMatcher(["/super-admin-dashboard(.*)"]);

interface ClerkPublicMetadata {
  role?: "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN";
}

/**
 * The per-request content policy (SEC-006). A fresh nonce for every request:
 * passed to Next.js (which reads it from the request's CSP header and stamps
 * its scripts) and to Clerk (`x-nonce`, read by `<ClerkProvider dynamic>`),
 * and sent to the browser as Content-Security-Policy-Report-Only until the
 * reports show it can be enforced. See lib/security/headers.ts.
 */
function contentSecurityPolicyFor(req: NextRequest) {
  const nonce = generateNonce();
  const reportUri = new URL(CSP_REPORT_PATH, req.nextUrl.origin).toString();
  const policy = contentSecurityPolicy({
    nonce,
    clerkPublishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    blobHost: blobPublicHost(process.env.BLOB_READ_WRITE_TOKEN),
    isProduction: process.env.NODE_ENV === "production",
    reportUri,
  });

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy-report-only", policy);

  return {
    /** Continue to the page, carrying the nonce to Next.js and Clerk. */
    next: () => NextResponse.next({ request: { headers: requestHeaders } }),
    /** Put the policy on whatever response goes back, redirects included. */
    apply: (response: NextResponse) => {
      response.headers.set("Content-Security-Policy-Report-Only", policy);
      response.headers.set("Reporting-Endpoints", `${CSP_REPORT_GROUP}="${reportUri}"`);
      return response;
    },
  };
}

export default clerkMiddleware(async (auth, req) => {
  const csp = contentSecurityPolicyFor(req);
  const { userId, sessionClaims } = await auth();

  // Allow public routes without authentication
  if (isPublicRoute(req)) {
    return csp.apply(csp.next());
  }

  // Require authentication for all protected routes
  if (!userId) {
    const signInUrl = new URL("/sign-in", req.url);
    signInUrl.searchParams.set("redirect_url", req.url);
    return csp.apply(NextResponse.redirect(signInUrl));
  }

  // Get user role from Clerk metadata
  const metadata = sessionClaims?.publicMetadata as ClerkPublicMetadata | undefined;
  const role = metadata?.role;

  // If user has no role yet, allow access (webhook might not have processed yet)
  // Server actions will handle authorization with database lookup
  if (!role) {
    // For new users without role, allow them through to complete setup
    // Server-side auth helpers will handle proper authorization
    return csp.apply(csp.next());
  }

  // Route protection based on role
  // These are quick checks using metadata for performance
  // Server actions MUST do database lookup for actual authorization

  if (isStudentRoute(req)) {
    if (role !== "STUDENT") {
      // Wrong role - redirect to home
      return csp.apply(NextResponse.redirect(new URL("/", req.url)));
    }
  }

  if (isAdminRoute(req)) {
    if (role !== "DEPT_ADMIN") {
      // Wrong role - redirect to home
      return csp.apply(NextResponse.redirect(new URL("/", req.url)));
    }
  }

  if (isSuperAdminRoute(req)) {
    if (role !== "SUPER_ADMIN") {
      // Wrong role - redirect to home
      return csp.apply(NextResponse.redirect(new URL("/", req.url)));
    }
  }

  // Allow access if all checks pass
  return csp.apply(csp.next());
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
