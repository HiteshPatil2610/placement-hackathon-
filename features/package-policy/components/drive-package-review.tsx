'use client';

import { useEffect, useState, useTransition } from 'react';
import { getDrivesForPackageReview } from '../queries/drives-for-review';
import { PackageConfirmationForm } from './package-confirmation-form';

type ReviewPage = Awaited<ReturnType<typeof getDrivesForPackageReview>>;

const EMPTY_PAGE: ReviewPage = { data: [], totalCount: 0, page: 1, pageSize: 25 };

/**
 * Loads its first page when it is first shown (the Settings "Package review"
 * section), not with the rest of Settings — UI audit F16.
 */
export function DrivePackageReview({ initial }: { initial?: ReviewPage }) {
  const [result, setResult] = useState<ReviewPage>(initial ?? EMPTY_PAGE);
  const [loaded, setLoaded] = useState(Boolean(initial));
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const pages = Math.max(1, Math.ceil(result.totalCount / result.pageSize));
  function load(page: number, term: string) {
    start(async () => {
      setError('');
      try { setResult(await getDrivesForPackageReview({ page, search: term })); setActiveSearch(term); setSelected(null); setLoaded(true); }
      catch { setError('Could not load drive packages. Please try again.'); }
    });
  }
  useEffect(() => {
    if (!initial) load(1, '');
    // First page only, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <section className="card" style={{ marginBottom: 16 }} aria-labelledby="drive-package-review-title">
    <h3 id="drive-package-review-title" className="section-title">Drive package confirmations</h3>
    <p className="text-secondary">Review annual INR CTC for centrally posted and department-posted drives. Unconfirmed packages cannot qualify as higher-package opportunities.</p>
    <form onSubmit={e => { e.preventDefault(); load(1, search); }} className="toolbar" role="search">
      <label htmlFor="drive-package-search" className="sr-only">Search company or role</label>
      <input id="drive-package-search" type="search" className="input toolbar-search" placeholder="Search company or role" value={search} onChange={e => setSearch(e.target.value)} maxLength={200} />
      <button className="btn btn-outline" disabled={pending}>Search</button>
    </form>
    {error && <p role="alert" style={{ color: 'var(--red)' }}>{error} <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(result.page, activeSearch)}>Retry</button></p>}
    {!loaded && !error && <p className="text-muted" role="status">Loading drive packages…</p>}
    <div className="table-wrap" role="region" aria-label="Drive packages" tabIndex={0}><table><thead><tr><th>Company / role</th><th>Origin</th><th>Advertised package</th><th>Review</th></tr></thead>
      <tbody>{result.data.map(drive => <tr key={drive.id}>
        <td><strong>{drive.companyName}</strong><div>{drive.roleName}</div></td>
        <td>{drive.isCentralDrive ? 'Central' : drive.department?.code ?? 'Department'}</td>
        <td>{drive.packageDisplay || 'Not specified'}</td>
        <td><button type="button" className="btn btn-ghost" disabled={pending} onClick={() => setSelected(selected === drive.id ? null : drive.id)} aria-expanded={selected === drive.id}>Review package</button>
          {selected === drive.id && <PackageConfirmationForm kind="DRIVE" id={drive.id} />}</td>
      </tr>)}</tbody></table></div>
    {loaded && result.data.length === 0 && <p>No drives match this search.</p>}
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 12 }}>
      <button type="button" className="btn btn-ghost" disabled={pending || result.page <= 1} onClick={() => load(result.page - 1, activeSearch)}>Previous</button>
      <span>Page {result.page} of {pages} · {result.totalCount} drives</span>
      <button type="button" className="btn btn-ghost" disabled={pending || result.page >= pages} onClick={() => load(result.page + 1, activeSearch)}>Next</button>
    </div>
  </section>;
}
