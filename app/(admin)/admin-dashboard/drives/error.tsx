"use client";

import { logSafeError } from "@/lib/security/safe-errors";

import { useEffect } from "react";

export default function AdminDrivesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logSafeError("Admin drives page error:", error);
  }, [error]);

  return (
    <div className="card" role="alert" style={{ textAlign: "center", padding: 40 }}>
      <h2 style={{ fontSize: 16, marginBottom: 6 }}>Unable to load drives.</h2>
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Something went wrong while fetching your department&apos;s drives. Nothing was changed.
      </p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Retry
      </button>
    </div>
  );
}
