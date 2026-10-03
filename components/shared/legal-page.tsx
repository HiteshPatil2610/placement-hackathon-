import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Public, static policy pages (/privacy, /terms). No session, no database:
 * Google's OAuth consent screen links here, so they must load for anyone.
 */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--surface-0)', padding: '40px 16px' }}>
      <article className="card" style={{ maxWidth: 760, margin: '0 auto', padding: 28, lineHeight: 1.6, overflowWrap: 'anywhere' }}>
        <Link href="/" style={{ color: 'var(--accent)', fontSize: 14 }}>
          ← CampusHire
        </Link>
        <h1 className="page-title" style={{ fontSize: 26, margin: '12px 0 4px' }}>
          {title}
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 20px' }}>Last updated {updated}</p>
        <div className="legal-body" style={{ fontSize: 15, color: 'var(--text-primary)' }}>
          {children}
        </div>
      </article>
    </main>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 6px' }}>{heading}</h2>
      {children}
    </section>
  );
}

/** Where questions go: the configured support address, else the placement office. */
export function ContactLine({ email }: { email?: string }) {
  return email ? (
    <a href={`mailto:${email}`} style={{ color: 'var(--accent)' }}>
      {email}
    </a>
  ) : (
    <>your college placement office</>
  );
}
