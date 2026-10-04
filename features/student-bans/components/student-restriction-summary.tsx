import Link from 'next/link';
import { getStudentBans } from '../queries/get-student-bans';
import { restrictionSummaryLine } from '../domain/notices';

/**
 * The student's own offer-rejection restriction, on their dashboard: what it
 * covers, how many drives have been assigned, which ones, and what is still
 * to come. Read-only; nothing here can change a ban. Renders nothing when
 * the student has no active restriction.
 */
export async function StudentRestrictionSummary({ studentId }: { studentId: string }) {
  let result;
  try {
    result = await getStudentBans(studentId);
  } catch {
    return null;
  }
  const active = result.bans.filter((ban) => !ban.waived && ban.target > 0);
  if (active.length === 0) return null;

  return (
    <section
      className="card"
      aria-labelledby="restriction-summary-title"
      style={{ padding: '14px 16px', borderLeft: '3px solid var(--amber)', display: 'grid', gap: 10 }}
    >
      <h2 id="restriction-summary-title" style={{ margin: 0, fontSize: 18, fontWeight: 500, letterSpacing: '-0.015em' }}>
        Application restriction
      </h2>
      {active.map((ban) => (
        <div key={ban.banId} style={{ display: 'grid', gap: 6, fontSize: 13 }}>
          <p style={{ margin: 0 }}>
            After declining the offer from <strong>{ban.companyName}</strong> ({ban.roleName}):{' '}
            {restrictionSummaryLine(ban)}
          </p>
          {ban.opportunities.some((opportunity) => opportunity.restricted) && (
            <ol style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
              {ban.opportunities
                .filter((opportunity) => opportunity.restricted)
                .map((opportunity) => (
                  <li key={opportunity.sequence}>
                    {opportunity.companyName} — {opportunity.roleName}
                  </li>
                ))}
            </ol>
          )}
        </div>
      ))}
      <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
        You still see every drive you qualify for and receive their notifications.{' '}
        <Link href="/student-dashboard/drives">See your drives</Link>
      </p>
    </section>
  );
}
