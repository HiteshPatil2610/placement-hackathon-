"use client";

import { createContext, useContext, type ReactNode } from "react";
import { SignOutButton as ClerkSignOutButton, useClerk, useUser } from "@clerk/nextjs";
import { IS_DEMO_CLIENT } from "@/lib/demo-mode";
import { demoSignOut } from "@/features/demo/actions/demo-session";

/**
 * The signed-in user as client components see it, from Clerk or — in demo
 * mode (lib/demo-mode.ts) — from the demo session the root layout passes in.
 * Components use these hooks instead of Clerk's directly, so they work the
 * same in both modes. `IS_DEMO_CLIENT` is a build-time constant, so each
 * build always calls the same hooks in the same order.
 */

export interface AppSessionUser {
  fullName: string | null;
  firstName: string | null;
  imageUrl: string | null;
}

const DemoSessionContext = createContext<AppSessionUser | null>(null);

export function DemoSessionProvider({ user, children }: { user: AppSessionUser | null; children: ReactNode }) {
  return <DemoSessionContext.Provider value={user}>{children}</DemoSessionContext.Provider>;
}

async function signOutOfDemo(redirectUrl: string) {
  await demoSignOut();
  window.location.assign(redirectUrl);
}

export function useAppUser(): { user: AppSessionUser | null } {
  if (IS_DEMO_CLIENT) {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- constant per build
    return { user: useContext(DemoSessionContext) };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks -- constant per build
  const { user } = useUser();
  return {
    user: user ? { fullName: user.fullName, firstName: user.firstName, imageUrl: user.imageUrl } : null,
  };
}

export function useAppSessionActions(): {
  signOut: (options?: { redirectUrl?: string }) => void;
  openUserProfile: () => void;
} {
  if (IS_DEMO_CLIENT) {
    return {
      signOut: (options) => void signOutOfDemo(options?.redirectUrl ?? "/sign-in"),
      openUserProfile: () =>
        window.alert("Demo mode: account settings (email, password, connected accounts) are handled by Clerk in the real app."),
    };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks -- constant per build
  const clerk = useClerk();
  return {
    signOut: (options) => void clerk.signOut({ redirectUrl: options?.redirectUrl ?? "/sign-in" }),
    openUserProfile: () => clerk.openUserProfile(),
  };
}

/** Clerk's SignOutButton, or the demo equivalent: wraps a single button child. */
export function AppSignOutButton({ redirectUrl = "/", children }: { redirectUrl?: string; children: ReactNode }) {
  if (IS_DEMO_CLIENT) {
    return (
      <span onClickCapture={() => void signOutOfDemo(redirectUrl)} style={{ display: "contents" }}>
        {children}
      </span>
    );
  }
  return <ClerkSignOutButton redirectUrl={redirectUrl}>{children}</ClerkSignOutButton>;
}
