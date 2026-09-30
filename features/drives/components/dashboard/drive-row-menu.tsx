"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { setDepartmentDriveStatus } from "../../actions/set-department-drive-status";
import type { DriveMenuItem } from "../../domain/drive-dashboard-status";
import type { DriveKind } from "../../domain/drive-kind";
import { driveActionHref } from "./drive-links";

/**
 * A drive row's less common actions. The items come from
 * `secondaryDriveActions`, which offers a lifecycle change only when the
 * server's transition rule allows it; the server action checks again, and a
 * success is shown only after it has succeeded.
 */

const CONFIRM_COPY: Record<"CLOSED" | "ARCHIVED", string> = {
  CLOSED:
    "Close this drive and mark it completed? Students can no longer apply. Applications already made are kept.",
  ARCHIVED: "Archive this drive? It becomes historical for your department.",
};

export function DriveRowMenu({
  driveId,
  kind,
  label,
  items,
}: {
  driveId: string;
  kind: DriveKind;
  /** The drive's name, for the button's accessible name. */
  label: string;
  items: DriveMenuItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<"CLOSED" | "ARCHIVED" | null>(null);
  const [isPending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onPointer);
    // Focus the first item so the menu is usable from the keyboard.
    listRef.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open, confirming]);

  function close(returnFocus = false) {
    setOpen(false);
    setConfirming(null);
    if (returnFocus) triggerRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const entries = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []
    );
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown" ? index + 1 : index - 1;
    entries[(next + entries.length) % entries.length]?.focus();
  }

  function transition(to: "CLOSED" | "ARCHIVED") {
    startTransition(async () => {
      const result = await setDepartmentDriveStatus({ driveId, status: to });
      if (!result.success) {
        toast({ title: "Could not update the drive", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: to === "CLOSED" ? "Drive closed and marked completed" : "Drive archived" });
      close();
      router.refresh();
    });
  }

  if (items.length === 0) return null;
  const links = items.filter((item) => item.kind === "link");
  const transitions = items.filter((item) => item.kind === "transition");

  return (
    <div className="drv-menu" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-outline btn-sm drv-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`More actions for ${label}`}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <MoreHorizontal size={15} aria-hidden />
      </button>

      {open && (
        <div className="drv-menu-list" id={menuId} role="menu" ref={listRef} aria-label={`Actions for ${label}`}>
          {confirming ? (
            <div className="drv-menu-confirm">
              <p style={{ margin: "0 0 10px" }}>{CONFIRM_COPY[confirming]}</p>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-primary btn-sm"
                  disabled={isPending}
                  onClick={() => transition(confirming)}
                >
                  {isPending ? "Saving…" : "Confirm"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-outline btn-sm"
                  disabled={isPending}
                  onClick={() => setConfirming(null)}
                >
                  Keep as is
                </button>
              </div>
            </div>
          ) : (
            <>
              {links.map((item) =>
                item.kind === "link" ? (
                  <Link
                    key={`${item.target}-${item.label}`}
                    role="menuitem"
                    className="drv-menu-item"
                    href={driveActionHref(item.target, driveId, kind)}
                    onClick={() => close()}
                  >
                    {item.label}
                  </Link>
                ) : null
              )}
              {transitions.length > 0 && <div className="drv-menu-sep" role="separator" />}
              {transitions.map((item) =>
                item.kind === "transition" ? (
                  <button
                    key={item.to}
                    type="button"
                    role="menuitem"
                    className="drv-menu-item"
                    onClick={() => setConfirming(item.to)}
                  >
                    {item.label}
                  </button>
                ) : null
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
