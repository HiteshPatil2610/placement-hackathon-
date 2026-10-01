'use client';
import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { confirmPackage } from '../actions/manage-package-policy';
import { getPackageConfirmationStatus } from '../queries/confirmation-status';

export function PackageConfirmationForm({ kind, id, onConfirmed }: {
  kind: 'DRIVE' | 'PLACEMENT'; id: string; onConfirmed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [basis, setBasis] = useState('');
  const [attested, setAttested] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getPackageConfirmationStatus>>>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let mounted = true;
    void getPackageConfirmationStatus({ kind, id }).then(value => { if (mounted) setStatus(value); });
    return () => { mounted = false; };
  }, [kind, id, revision]);
  const router = useRouter();
  const prefix = `ctc-${id}`;
  return <div style={{ marginTop: 10 }}>
    <p className="text-muted">{status
      ? `Confirmed annual INR CTC: ${status.amount} LPA · ${status.by} · ${new Date(status.at).toLocaleString('en-IN')}. Basis: ${status.basis}`
      : 'Annual INR CTC is unconfirmed. Placed students cannot use this amount for an upgrade.'}</p>
    <button type="button" className="btn btn-ghost" onClick={() => setOpen(!open)} aria-expanded={open}>Confirm annual CTC for upgrade eligibility</button>
    {open && <fieldset disabled={pending}>
      <legend>Confirmed package (annual INR CTC)</legend>
      <label htmlFor={`${prefix}-amount`}>Amount in LPA</label>
      <input id={`${prefix}-amount`} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} />
      <label htmlFor={`${prefix}-basis`}>Basis / reference</label>
      <textarea id={`${prefix}-basis`} value={basis} onChange={e => setBasis(e.target.value)} maxLength={2000} />
      <label><input type="checkbox" checked={attested} onChange={e => setAttested(e.target.checked)} /> I confirm this is annual INR CTC, using the guaranteed minimum for a range, not a monthly stipend or foreign currency.</label>
      <button type="button" className="btn btn-primary" disabled={!attested || !amount || basis.trim().length < 3} onClick={() => start(async () => {
        const result = await confirmPackage({ kind, id, amount, basis, annualInrCtc: true });
        setMessage(result.success ? result.message : result.error);
        if (result.success) { setRevision(v => v + 1); onConfirmed?.(); router.refresh(); }
      })}>{pending ? 'Confirming…' : 'Confirm annual package'}</button>
      <p role="status">{message}</p>
    </fieldset>}
  </div>;
}
