import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/toaster";
import { DemoSessionProvider } from "@/components/auth/app-session";
import { isDemoMode } from "@/lib/demo-mode";
import { getOrCreateUser } from "@/lib/auth";
import "./globals.css";

// Oxford design language typeface (ui-context.md §3).
const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-sans",
});

// Wording for the sign-in / sign-up design (see ui-context.md §4.3).
const clerkLocalization = {
  dividerText: "or with email",
  formFieldInputPlaceholder__emailAddress: "Email address",
  formFieldInputPlaceholder__password: "Password",
  formFieldAction__forgotPassword: "Forgotten password?",
};

export const metadata: Metadata = {
  title: "CampusHire",
  description: "Campus placement management platform",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const body = (
    <html lang="en">
      <body className={`${schibsted.variable} antialiased`}>
        {children}
        <Toaster />
      </body>
    </html>
  );

  // Demo mode (lib/demo-mode.ts): no Clerk; the signed-in demo account's
  // name is handed to the client session hooks instead.
  if (isDemoMode()) {
    const user = await getOrCreateUser();
    const fullName = user?.name ?? null;
    return (
      <DemoSessionProvider
        user={user ? { fullName, firstName: fullName?.split(" ")[0] ?? null, imageUrl: null } : null}
      >
        {body}
      </DemoSessionProvider>
    );
  }

  return (
    // `dynamic`: Clerk reads this request's CSP nonce (set by middleware.ts)
    // and stamps it on clerk-js, so the nonce-based content policy lets Clerk
    // run without 'unsafe-inline' (SEC-006). It also makes every page render
    // per request — required anyway, since a nonce is per request.
    <ClerkProvider localization={clerkLocalization} dynamic>
      {body}
    </ClerkProvider>
  );
}
