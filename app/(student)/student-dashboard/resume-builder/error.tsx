"use client";

import { logSafeError } from "@/lib/security/safe-errors";
import { useEffect } from "react";
import Link from "next/link";

export default function ResumeBuilderError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logSafeError("Resume builder error:", error);
  }, [error]);

  return (
    <div style={{ padding: "60px 32px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
      <h2 style={{ fontSize: 20, fontWeight: 500, letterSpacing: "-0.02em", marginBottom: 8 }}>
        Could not build your resume
      </h2>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 24 }}>
        Something went wrong loading your profile. Try again, or check that your profile is set up.
      </p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/student-dashboard/profile" className="btn btn-outline">
          Go to profile
        </Link>
      </div>
    </div>
  );
}
