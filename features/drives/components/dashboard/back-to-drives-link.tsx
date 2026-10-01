"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DRIVE_LIST_PATH, DRIVE_LIST_STATE_KEY } from "./drive-links";

/**
 * "Back to Drives", returning to the list as the admin left it — search,
 * filters, tab, sort and page — when this browser tab remembers it, and to
 * the default list otherwise. Only a path under the drive list is accepted.
 */
export function readDriveListHref(): string {
  try {
    const saved = window.sessionStorage.getItem(DRIVE_LIST_STATE_KEY);
    if (saved && (saved === DRIVE_LIST_PATH || saved.startsWith(`${DRIVE_LIST_PATH}?`))) {
      return saved;
    }
  } catch {
    // Storage unavailable: the default list is fine.
  }
  return DRIVE_LIST_PATH;
}

export function BackToDrivesLink() {
  const [href, setHref] = useState(DRIVE_LIST_PATH);

  useEffect(() => {
    setHref(readDriveListHref());
  }, []);

  return (
    <Link href={href} className="drv-back">
      <ArrowLeft size={14} aria-hidden />
      Back to Drives
    </Link>
  );
}
