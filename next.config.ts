import type { NextConfig } from "next";
import { blobPublicHost, imageRemotePatterns, staticSecurityHeaders } from "./lib/security/headers";

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js" advertising the framework (SEC-006).
  poweredByHeader: false,
  // Static security headers on every response, pages and API routes alike
  // (SEC-006). The per-request, nonce-based content policy is set by
  // middleware.ts. Both live in lib/security/headers.ts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: staticSecurityHeaders({ isProduction: process.env.NODE_ENV === "production" }),
      },
    ];
  },
  images: {
    // Next 16 requires the qualities in use to be listed (the landing
    // screenshots ask for 85).
    qualities: [75, 85],
    // Company logos are the only remote images next/image optimizes, and they
    // live in THIS project's Vercel Blob store — not any store (SEC-022). The
    // store host comes from the token the app already uses for uploads.
    remotePatterns: imageRemotePatterns(blobPublicHost(process.env.BLOB_READ_WRITE_TOKEN)),
  },
};

export default nextConfig;
