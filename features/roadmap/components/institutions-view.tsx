import { ISOLATION_SUITE, SAMPLE_TENANTS, TENANT_MIGRATION_STEPS } from "../data/part2-sample";

/**
 * Roadmap 2.6: colleges as separate tenants. The tenant list, the
 * expand -> backfill -> dual-validate -> switch -> contract migration, and
 * the cross-tenant isolation suite that must pass before a second college
 * is admitted.
 */

const TENANT_BADGE: Record<string, string> = { LIVE: "badge-green", PILOT: "badge-amber", INVITED: "badge-gray" };
const RESULT_BADGE: Record<string, string> = { Pass: "badge-green", Pending: "badge-amber", Passed: "badge-green", "Not run": "badge-gray" };

export function InstitutionsView() {
  const passed = ISOLATION_SUITE.filter((row) => row.own === "Pass" && row.other === "Pass").length;
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Institution</th><th>Code</th><th>Status</th><th>Students</th><th>Departments</th><th>Admins</th><th>Isolation suite</th></tr>
          </thead>
          <tbody>
            {SAMPLE_TENANTS.map((tenant) => (
              <tr key={tenant.code}>
                <td><strong>{tenant.name}</strong></td>
                <td>{tenant.code}</td>
                <td><span className={`badge ${TENANT_BADGE[tenant.status]}`}>{tenant.status.toLowerCase()}</span></td>
                <td>{tenant.students.toLocaleString("en-IN")}</td>
                <td>{tenant.departments}</td>
                <td>{tenant.admins}</td>
                <td><span className={`badge ${RESULT_BADGE[tenant.isolation]}`}>{tenant.isolation}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Tenant migration</h2>
          <ol style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 10 }}>
            {TENANT_MIGRATION_STEPS.map((step, index) => (
              <li key={step.step} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span
                  aria-hidden
                  style={{
                    width: 22, height: 22, borderRadius: 11, flexShrink: 0, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 600,
                    background: step.done ? "var(--teal)" : "var(--surface-1)", color: step.done ? "#fff" : "var(--text-secondary)",
                  }}
                >
                  {step.done ? "✓" : index + 1}
                </span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{step.step} {step.done ? "" : <span className="badge badge-gray" style={{ fontSize: 11 }}>to do</span>}</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{step.detail}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Cross-tenant isolation suite</h2>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 0 }}>
            {passed} of {ISOLATION_SUITE.length} areas pass. No second college is admitted until every row passes.
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Area</th><th>Own tenant</th><th>Other tenant refused</th></tr></thead>
              <tbody>
                {ISOLATION_SUITE.map((row) => (
                  <tr key={row.area}>
                    <td>{row.area}</td>
                    <td><span className={`badge ${RESULT_BADGE[row.own]}`}>{row.own}</span></td>
                    <td><span className={`badge ${RESULT_BADGE[row.other]}`}>{row.other}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
