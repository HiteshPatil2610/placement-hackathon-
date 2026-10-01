'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { savePackagePolicy, processPendingPackageNotifications } from '../actions/manage-package-policy';
import type { readPackagePolicy } from '../queries/policy';

export function PackagePolicyCard({ policy, editable = false }: {
  policy: Awaited<ReturnType<typeof readPackagePolicy>>; editable?: boolean;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(policy?.enabled ?? false);
  const [multiplier, setMultiplier] = useState(policy?.multiplier ?? '1.50');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();
  if (!policy) return <div className="card">Higher-package policy is unavailable. Reload after the database migration is ready.</div>;
  if (!editable) return <div className="card"><h3 className="section-title">Higher-package opportunities</h3>
    <p className="text-secondary">{policy.enabled ? `Placed students must qualify for a package strictly above their highest confirmed active offer × ${policy.multiplier}.` : 'Placed students cannot apply to new drives while this policy is disabled.'} Set by Super Admin.</p></div>;
  const preview = Number(multiplier);
  const hint = { fontSize: 12, margin: '6px 0 0', lineHeight: 1.5 } as const;
  return <section className="card" aria-labelledby="package-policy-title" style={{ display: 'grid', gap: 16 }}>
    <h3 id="package-policy-title" className="section-title" style={{ margin: 0 }}>Higher-package opportunities for placed students</h3>
    <p className="text-secondary" style={{ margin: 0 }}>Changes apply to new eligibility now. Submitted applications and placement history are preserved.</p>
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} disabled={pending} /> Enable higher-package applications</label>
    <div className="field" style={{ margin: 0 }}>
      <label htmlFor="package-multiplier">Package multiplier (X)</label>
      <input id="package-multiplier" type="text" inputMode="decimal" value={multiplier} style={{ maxWidth: 200 }}
        onChange={e => setMultiplier(e.target.value)} disabled={pending} aria-describedby="package-preview" />
      <p id="package-preview" className="text-muted" style={hint}>Example only: 5 LPA × {multiplier || 'X'} = {Number.isFinite(preview) ? (5 * preview).toFixed(2) : '—'} LPA. Only packages strictly above that threshold qualify; equal does not qualify. Allowed X: 1–10, up to two decimal places.</p>
    </div>
    <div className="field" style={{ margin: 0 }}>
      <label htmlFor="package-policy-reason">Reason for change</label>
      <textarea id="package-policy-reason" value={reason} onChange={e => setReason(e.target.value)} maxLength={2000} disabled={pending}
        rows={3} style={{ maxWidth: 560, resize: 'vertical' }} aria-describedby="package-policy-reason-hint" />
      <p id="package-policy-reason-hint" className="text-muted" style={hint}>Confirm annual INR CTC amounts on drives and placements before enabling. Unknown packages do not grant exceptions.</p>
    </div>
    <div style={{ display: 'flex', gap: 8 }}>
      <button className="btn btn-primary" disabled={pending || reason.trim().length < 3} onClick={() => start(async () => {
        const result = await savePackagePolicy({ enabled, multiplier, reason, expectedVersion: policy.version });
        setMessage(result.success ? result.message : result.error);
        if (result.success) { setReason(''); router.refresh(); }
      })}>{pending ? 'Saving…' : 'Save package policy'}</button>
      <button className="btn btn-ghost" disabled={pending} onClick={() => { setEnabled(policy.enabled); setMultiplier(policy.multiplier); setReason(''); setMessage(''); }}>Cancel</button>
    </div>
    <p role="status" style={{ margin: 0, fontSize: 13, display: message ? undefined : 'none' }}>{message}</p>
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, display: 'grid', gap: 8, justifyItems: 'start' }}>
      <button type="button" className="btn btn-outline btn-sm" disabled={pending} onClick={() => start(async () => {
        const result = await processPendingPackageNotifications();
        setMessage(result.success ? result.message : result.error);
      })}>Process pending drive notifications</button>
      <p className="text-muted" style={{ ...hint, margin: 0 }}>Eligibility changes immediately. Background notifications are checked in batches of 25 students, also on visits and by the daily scheduled job.</p>
      <p className="text-muted" style={{ ...hint, margin: 0 }}>Policy version {policy.version}{policy.updatedBy ? ` · changed by ${policy.updatedBy}` : ''}{policy.updatedAt ? ` · ${new Date(policy.updatedAt).toLocaleString('en-IN')}` : ''}</p>
    </div>
  </section>;
}
