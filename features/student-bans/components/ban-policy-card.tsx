'use client';

import { useId, useState, useTransition } from 'react';
import { useToast } from '@/hooks/use-toast';
import { saveBanPolicy } from '../actions/manage-ban';

/**
 * Super Admin settings: the institution default N for offer-rejection bans.
 * Saving is version-checked, so two Super Admins cannot overwrite each other
 * unknowingly, and it only affects bans issued afterwards.
 */
export function BanPolicyCard({
  policy,
}: {
  policy: { count: number; version: number; updatedAt: Date | null; updatedByName: string | null } | null;
}) {
  const { toast } = useToast();
  const inputId = useId();
  const helpId = useId();
  const [value, setValue] = useState(policy ? String(policy.count) : '');
  const [version, setVersion] = useState(policy?.version ?? 1);
  const [saved, setSaved] = useState(policy?.count ?? null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const count = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(count) && count >= 0 && count <= 100;
  const dirty = valid && count !== saved;

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await saveBanPolicy({ count, expectedVersion: version });
      if (result.success) {
        setVersion(result.version);
        setSaved(count);
        toast({ title: 'Ban policy saved', description: 'It applies to bans issued from now on.' });
      } else {
        setError(result.error);
      }
    });

  return (
    <section className="card" aria-labelledby={`${inputId}-title`} style={{ padding: 16, display: 'grid', gap: 10 }}>
      <h2 id={`${inputId}-title`} style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
        Offer rejection restriction
      </h2>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
        When a department admin records that a placed student rejected an offer, the student may not apply to their next
        N eligible drives. Department admins issue bans using this number; they cannot change it. Changes apply to bans
        issued after you save — existing bans keep their count (adjust or waive one from the student&apos;s record).
      </p>

      {policy === null ? (
        <div role="alert" style={{ color: 'var(--red)', fontSize: 13 }}>
          The policy could not be read. Department admins cannot issue bans until it can.
        </div>
      ) : (
        <>
          <div className="field" style={{ maxWidth: 260 }}>
            <label htmlFor={inputId}>Number of eligible drives</label>
            <input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={value}
              aria-describedby={helpId}
              aria-invalid={!valid}
              onChange={(event) => setValue(event.target.value)}
            />
          </div>
          <div id={helpId} style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {!valid
              ? 'Enter a whole number from 0 to 100.'
              : count === 0
                ? 'With 0, a rejected offer is withdrawn without any restriction.'
                : `With ${count}, opportunities 1–${count} are restricted and ${count + 1} onward are available.`}
            {policy.updatedAt &&
              ` Last changed ${new Date(policy.updatedAt).toLocaleString('en-IN')}${policy.updatedByName ? ` by ${policy.updatedByName}` : ''}.`}
          </div>
          {error && (
            <div role="alert" style={{ color: 'var(--red)', fontSize: 12 }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={!dirty || isPending} onClick={save}>
              {isPending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isPending || String(saved ?? '') === value}
              onClick={() => {
                setValue(String(saved ?? ''));
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Department admin: the policy, read-only. */
export function BanPolicySummary({
  policy,
}: {
  policy: { count: number; updatedAt: Date | null } | null;
}) {
  return (
    <div className="card" style={{ padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
      {policy ? (
        <>
          Current offer-rejection ban: <strong style={{ color: 'var(--text-primary)' }}>{policy.count}</strong> eligible
          drive{policy.count === 1 ? '' : 's'}. Set by the Super Admin
          {policy.updatedAt ? `, last changed ${new Date(policy.updatedAt).toLocaleDateString('en-IN')}` : ''}.
        </>
      ) : (
        'The offer-rejection ban policy could not be read.'
      )}
    </div>
  );
}
