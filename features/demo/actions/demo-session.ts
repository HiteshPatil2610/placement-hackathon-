"use server";

import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { DEMO_SESSION_COOKIE, isDemoMode } from "@/lib/demo-mode";
import { roleForPath, safeNextPath } from "../tour";

/**
 * Demo sign-in and sign-out (demo mode only). Signing in sets a cookie naming
 * a seeded demo account; there is no password check because every account is
 * dummy data on a local database. Both refuse outside demo mode, so these
 * actions are inert in a real deployment.
 */

export type DemoSignInResult = { success: true; redirectTo: string } | { success: false; error: string };

const HOME: Record<string, string> = {
  STUDENT: "/student-dashboard",
  DEPT_ADMIN: "/admin-dashboard",
  SUPER_ADMIN: "/super-admin-dashboard",
};

/**
 * `next` (optional) is where to go after signing in — used by the demo tour.
 * It must be a same-site path belonging to the account's own role area;
 * anything else falls back to the role's home.
 */
export async function demoSignIn(email: string, next?: string): Promise<DemoSignInResult> {
  if (!isDemoMode()) return { success: false, error: "Demo sign-in is not available." };
  const user = await prisma.user.findFirst({
    where: { email: { equals: String(email ?? "").trim(), mode: "insensitive" }, clerkId: { startsWith: "demo_" } },
    select: { clerkId: true, role: true },
  });
  if (!user?.clerkId) {
    return { success: false, error: "No demo account has that email. Pick one of the demo accounts below." };
  }
  (await cookies()).set(DEMO_SESSION_COOKIE, user.clerkId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  const path = safeNextPath(next);
  const destination = path && roleForPath(path) === user.role ? path : null;
  return { success: true, redirectTo: destination ?? HOME[user.role] ?? "/" };
}

export async function demoSignOut(): Promise<void> {
  if (!isDemoMode()) return;
  (await cookies()).delete(DEMO_SESSION_COOKIE);
}

/** The demo accounts shown on the sign-in page. */
export async function listDemoAccounts() {
  if (!isDemoMode()) return [];
  const users = await prisma.user.findMany({
    where: { clerkId: { startsWith: "demo_" } },
    select: {
      email: true,
      name: true,
      role: true,
      student: { select: { name: true, department: { select: { code: true } } } },
      departmentAdmin: { select: { department: { select: { code: true } } } },
    },
    orderBy: [{ role: "desc" }, { email: "asc" }],
  });
  return users.map((user) => ({
    email: user.email,
    role: user.role,
    name: user.student?.name ?? user.name ?? null,
    department: user.student?.department.code ?? user.departmentAdmin?.department.code ?? null,
  }));
}
