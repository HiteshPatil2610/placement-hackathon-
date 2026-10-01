"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

/*
 * A confirmation for a consequential action, built on the managed Radix
 * dialog so it behaves as a modal (UI audit F05): `role="alertdialog"` with a
 * title and description, focus moves to Cancel when it opens, Tab and
 * Shift+Tab stay inside, the rest of the page is hidden from assistive
 * technology, Escape / Cancel close it, and focus returns to the trigger.
 *
 * Clicking the backdrop does not dismiss it — a confirmation needs an explicit
 * answer. If the action's onClick returns a promise, the dialog stays open
 * with both buttons disabled until it settles, so a second click cannot send
 * the action twice and the outcome is reported by the caller, not assumed.
 */

interface AlertDialogContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  pending: boolean;
  setPending: (pending: boolean) => void;
  cancelRef: React.RefObject<HTMLButtonElement>;
}

const AlertDialogContext = React.createContext<AlertDialogContextValue | null>(null);

function useAlertDialog() {
  const context = React.useContext(AlertDialogContext);
  if (!context) {
    throw new Error("AlertDialog components must be used within AlertDialog");
  }
  return context;
}

export function AlertDialog({
  children,
  open: controlledOpen,
  onOpenChange,
}: {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  const open = controlledOpen ?? internalOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      // While the action runs the dialog cannot be dismissed.
      if (!next && pending) return;
      (onOpenChange ?? setInternalOpen)(next);
    },
    [onOpenChange, pending]
  );

  return (
    <AlertDialogContext.Provider value={{ open, setOpen, pending, setPending, cancelRef }}>
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        {children}
      </DialogPrimitive.Root>
    </AlertDialogContext.Provider>
  );
}

/** The trigger is the child element itself (one control, one tab stop). */
export function AlertDialogTrigger({ children }: { children: React.ReactElement }) {
  return <DialogPrimitive.Trigger asChild>{children}</DialogPrimitive.Trigger>;
}

export function AlertDialogContent({ children }: { children: React.ReactNode }) {
  const { cancelRef, pending } = useAlertDialog();

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="alert-dialog-overlay" />
      <DialogPrimitive.Content
        role="alertdialog"
        className="alert-dialog-content"
        aria-busy={pending || undefined}
        onOpenAutoFocus={(event) => {
          // The safe choice gets focus first for a consequential action.
          if (cancelRef.current) {
            event.preventDefault();
            cancelRef.current.focus();
          }
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function AlertDialogHeader({ children }: { children: React.ReactNode }) {
  return <div style={{ marginBottom: "16px" }}>{children}</div>;
}

export function AlertDialogTitle({ children }: { children: React.ReactNode }) {
  return (
    <DialogPrimitive.Title style={{ fontSize: "18px", fontWeight: 600, margin: "0 0 8px" }}>
      {children}
    </DialogPrimitive.Title>
  );
}

export function AlertDialogDescription({ children }: { children: React.ReactNode }) {
  return (
    <DialogPrimitive.Description
      style={{ fontSize: "14px", lineHeight: 1.5, margin: 0, color: "var(--text-secondary)" }}
    >
      {children}
    </DialogPrimitive.Description>
  );
}

export function AlertDialogFooter({ children }: { children: React.ReactNode }) {
  return <div className="alert-dialog-footer">{children}</div>;
}

export function AlertDialogCancel({ children }: { children: React.ReactNode }) {
  const { cancelRef, pending } = useAlertDialog();

  return (
    <DialogPrimitive.Close asChild>
      <button ref={cancelRef} type="button" className="btn btn-outline" disabled={pending}>
        {children}
      </button>
    </DialogPrimitive.Close>
  );
}

export function AlertDialogAction({
  children,
  onClick,
  pendingLabel = "Working…",
}: {
  children: React.ReactNode;
  /** May return a promise; the dialog stays open until it settles. */
  onClick?: () => void | Promise<unknown>;
  pendingLabel?: string;
}) {
  const { setOpen, pending, setPending } = useAlertDialog();

  async function run() {
    const result = onClick?.();
    if (result && typeof (result as Promise<unknown>).then === "function") {
      setPending(true);
      try {
        await result;
      } finally {
        setPending(false);
      }
    }
    setOpen(false);
  }

  return (
    <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void run()}>
      {pending ? pendingLabel : children}
    </button>
  );
}
