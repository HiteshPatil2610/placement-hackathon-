"use client";

import { useState } from "react";
import { demoSignIn } from "../actions/demo-session";
import { ROADMAP_ITEMS, TOUR_ACCOUNTS, TOUR_STEPS, type TourRole } from "../tour";

/**
 * The guided demo tour: sign in as any role with one click, follow a
 * scripted walkthrough, and see what is working versus a preview.
 */

const ROLE_SHORT: Record<TourRole, string> = { STUDENT: "Student", DEPT_ADMIN: "Dept admin", SUPER_ADMIN: "TPO" };
/** In running text: "as student", "as dept admin", "as TPO" (an acronym stays upper case). */
const ROLE_IN_TEXT: Record<TourRole, string> = { STUDENT: "student", DEPT_ADMIN: "dept admin", SUPER_ADMIN: "TPO" };
const ROLE_BADGE: Record<TourRole, string> = { STUDENT: "badge-accent", DEPT_ADMIN: "badge-teal", SUPER_ADMIN: "badge-gold" };

export function DemoTour() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(role: TourRole, href?: string) {
    const account = TOUR_ACCOUNTS.find((item) => item.role === role)!;
    setBusy(href ?? role);
    setError(null);
    const result = await demoSignIn(account.email, href);
    if (!result.success) {
      setError(result.error);
      setBusy(null);
      return;
    }
    window.location.assign(result.redirectTo);
  }

  const real = ROADMAP_ITEMS.filter((item) => item.status === "REAL").length;

  return (
    <main style={{ maxWidth: 1080, margin: "0 auto", padding: "40px 16px 64px", display: "grid", gap: 28 }}>
      <header style={{ display: "grid", gap: 8 }}>
        <span className="badge badge-amber" style={{ justifySelf: "start" }}>Demo mode · fictional data on a local database</span>
        <h1 style={{ fontSize: 34, fontWeight: 500, letterSpacing: "-0.03em", margin: 0 }}>CampusHire demo tour</h1>
        <p style={{ fontSize: 15, color: "var(--text-secondary)", margin: 0, maxWidth: 760 }}>
          A campus placement platform for students, department placement coordinators and the Training &amp; Placement Officer.
          Pick a role to explore freely, or follow the walkthrough. Every button signs you in as the right person and opens the right page.
        </p>
        {error && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{error}</div>}
      </header>

      <section style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))" }}>
        {TOUR_ACCOUNTS.map((account) => (
          <div key={account.role} className="card" style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <span className={`badge ${ROLE_BADGE[account.role]}`} style={{ justifySelf: "start" }}>{account.label}</span>
            <strong style={{ fontSize: 17 }}>{account.name}</strong>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{account.blurb}</span>
            <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} disabled={busy !== null} onClick={() => go(account.role)}>
              {busy === account.role ? "Signing in…" : `Explore as ${ROLE_IN_TEXT[account.role]}`}
            </button>
          </div>
        ))}
      </section>

      <section style={{ display: "grid", gap: 12 }}>
        <h2 style={{ fontSize: 22, fontWeight: 500, margin: 0 }}>Guided walkthrough · about 10 minutes</h2>
        <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
          {TOUR_STEPS.map((step, index) => (
            <li key={`${step.href}-${index}`} className="card" style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
              <span aria-hidden style={{ width: 28, height: 28, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--accent-light)", color: "var(--accent)", fontWeight: 600, fontSize: 13, flexShrink: 0 }}>
                {index + 1}
              </span>
              <div style={{ flex: 1, minWidth: 240, display: "grid", gap: 4 }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <strong style={{ fontSize: 15 }}>{step.title}</strong>
                  <span className={`badge ${ROLE_BADGE[step.role]}`} style={{ fontSize: 10 }}>{ROLE_SHORT[step.role]}</span>
                  {step.roadmap && <span className="badge badge-gray" style={{ fontSize: 10 }}>Roadmap {step.roadmap}</span>}
                  <span className={`badge ${step.status === "REAL" ? "badge-green" : "badge-amber"}`} style={{ fontSize: 10 }}>
                    {step.status === "REAL" ? "Working" : "Preview"}
                  </span>
                </div>
                <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{step.tryThis}</span>
              </div>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => go(step.role, step.href)}>
                {busy === step.href ? "Opening…" : "Open"}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section style={{ display: "grid", gap: 12 }}>
        <h2 style={{ fontSize: 22, fontWeight: 500, margin: 0 }}>EDTECH roadmap status</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
          {real} of {ROADMAP_ITEMS.length} items work end to end today. The rest are previews on sample data: their screens are interactive,
          nothing is saved, and the rules behind them are already written and tested for the full build.
        </p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Item</th><th>Feature</th><th>Status</th><th>Where</th></tr></thead>
            <tbody>
              {ROADMAP_ITEMS.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td>{item.title}</td>
                  <td><span className={`badge ${item.status === "REAL" ? "badge-green" : "badge-amber"}`}>{item.status === "REAL" ? "Working" : "Preview"}</span></td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy !== null} onClick={() => go(item.role, item.href)}>
                      Open as {ROLE_IN_TEXT[item.role]} →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
