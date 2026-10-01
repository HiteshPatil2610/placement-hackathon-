"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ConfigureDriveError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Drive configuration error:", error);
  }, [error]);

  return (
    <div className="card" role="alert" style={{ textAlign: "center", padding: 40 }}>
      <h2 style={{ fontSize: 16, marginBottom: 6 }}>Configuration failed to load.</h2>
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Your saved draft is unaffected. Try again, or go back to the drive list.
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        <button type="button" className="btn btn-primary" onClick={reset}>
          Retry
        </button>
        <Link href="/admin-dashboard/drives" className="btn btn-outline">
          Back to Drives
        </Link>
      </div>
    </div>
  );
}
