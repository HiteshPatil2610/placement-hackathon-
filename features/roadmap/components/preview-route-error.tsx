"use client";

import { useEffect } from "react";
import { logSafeError } from "@/lib/security/safe-errors";

/** The error state every roadmap preview route shares. */
export default function PreviewRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    logSafeError("Roadmap preview error:", error);
  }, [error]);

  return (
    <div style={{ padding: "60px 32px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
      <h2 style={{ fontSize: 20, fontWeight: 500, letterSpacing: "-0.02em", marginBottom: 8 }}>Could not load this preview</h2>
      <p style={{ fontSize: 14, marginBottom: 24 }}>Something went wrong. Try again in a moment.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
