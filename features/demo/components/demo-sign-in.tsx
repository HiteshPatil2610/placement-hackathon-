"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { demoSignIn, listDemoAccounts } from "../actions/demo-session";

/**
 * Demo mode's sign-in form, in place of Clerk's (components/auth/auth-shell).
 * It reuses the `cl-*` classes the auth shell already styles, so it looks
 * like the real form. Any password is accepted: every account is dummy data.
 */

type DemoAccount = Awaited<ReturnType<typeof listDemoAccounts>>[number];

const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student",
  DEPT_ADMIN: "Department admin",
  SUPER_ADMIN: "Super admin",
};

export function DemoSignIn() {
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listDemoAccounts().then(setAccounts);
  }, []);

  async function signIn(target: string) {
    setBusy(true);
    setError(null);
    const result = await demoSignIn(target);
    if (!result.success) {
      setError(result.error);
      setBusy(false);
      return;
    }
    const redirect = new URLSearchParams(window.location.search).get("redirect_url");
    const sameOrigin = redirect && new URL(redirect, window.location.origin).origin === window.location.origin;
    window.location.assign(sameOrigin ? redirect : result.redirectTo);
  }

  return (
    <div className="cl-card cl-signIn-start" style={{ display: "grid", gap: 14 }}>
      <form
        style={{ display: "grid", gap: 14 }}
        onSubmit={(event) => {
          event.preventDefault();
          void signIn(email);
        }}
      >
        <div className="cl-formField">
          <label className="sr-only" htmlFor="demo-email">Email address</label>
          <input
            id="demo-email"
            className="cl-formFieldInput"
            type="email"
            placeholder="Email address"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            required
          />
        </div>
        <div className="cl-formField">
          <label className="sr-only" htmlFor="demo-password">Password</label>
          <input
            id="demo-password"
            className="cl-formFieldInput"
            type="password"
            placeholder="Password (any value in demo mode)"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error && <div className="cl-formFieldErrorText" role="alert">{error}</div>}
        <button type="submit" className="cl-formButtonPrimary glow-border glow-border--spin" disabled={busy}>
          {busy ? "Signing in…" : "Continue"}
        </button>
      </form>

      <div style={{ textAlign: "left", fontSize: 13, color: "var(--ox-text-muted)" }}>
        <Link
          href="/demo-tour"
          style={{ display: "block", margin: "0 0 10px", padding: "10px 12px", borderRadius: 10, background: "var(--ox-blue)", color: "var(--ox-white)", textDecoration: "none", fontWeight: 500, textAlign: "center" }}
        >
          New here? Take the guided demo tour →
        </Link>
        <div style={{ fontWeight: 600, color: "var(--ox-text-strong)", margin: "6px 0" }}>
          Demo accounts <span style={{ fontWeight: 400 }}>· click one to sign in</span>
        </div>
        <div style={{ display: "grid", gap: 6, maxHeight: 220, overflowY: "auto" }}>
          {accounts.map((account) => (
            <button
              key={account.email}
              type="button"
              disabled={busy}
              onClick={() => void signIn(account.email)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid var(--ox-field-border)",
                background: "var(--ox-white)",
                cursor: "pointer",
                textAlign: "left",
                font: "inherit",
              }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", color: "var(--ox-text-strong)" }}>
                  {account.name ?? account.email}
                </span>
                <span style={{ display: "block", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {account.email}
                </span>
              </span>
              <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                {ROLE_LABEL[account.role] ?? account.role}
                {account.department ? ` · ${account.department}` : ""}
              </span>
            </button>
          ))}
          {accounts.length === 0 && <span>No demo accounts yet. Run the demo seed.</span>}
        </div>
      </div>
    </div>
  );
}

export function DemoSignUpNote() {
  return (
    <div className="cl-card cl-signUp-start" style={{ fontSize: 14, color: "var(--ox-text-body)", textAlign: "left", lineHeight: 1.6 }}>
      <p style={{ margin: "0 0 10px" }}>
        <strong>Demo mode.</strong> Registration (email verification, roster matching and approval) runs through Clerk in the real app.
      </p>
      <p style={{ margin: 0 }}>
        To explore, use <strong>Sign In</strong> and pick one of the demo accounts: a student, a department admin or the super admin.
      </p>
    </div>
  );
}
