import { loadPackageDecisions } from '../queries/package-decisions';

/** Caller has already authorized this student ID. */
export async function StudentPackageSummary({ studentId }: { studentId: string }) {
  const [decision] = await loadPackageDecisions([studentId], []);
  if (!decision?.placed) return null;
  return <section className="card" style={{ marginBottom: 16 }}>
    <h3 className="section-title">Your higher-package opportunities</h3>
    <p className="text-secondary">{!decision.enabled ? 'You are placed. Higher-package applications are currently disabled.' :
      !decision.baseline ? 'Your active placement packages need confirmation as annual INR CTC. Contact your department admin.' :
        `Your highest active offer is ${decision.baseline} LPA. You can apply to eligible drives strictly above ${decision.threshold} LPA (${decision.multiplier}× rule), subject to any application restrictions.`}</p>
    <p className="text-muted">You remain placed in college records. Applying does not withdraw an existing offer.</p>
  </section>;
}
