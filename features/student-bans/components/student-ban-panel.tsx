'use client';

import { useCallback, useEffect, useId, useRef, useState, useTransition } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { getStudentPlacements, type PlacementView } from '@/features/students/queries/get-student-placements';
import { getStudentBans, type StudentBansResult, type StudentBanView } from '../queries/get-student-bans';
import { rejectOfferAndBan } from '../actions/reject-offer-and-ban';
import { adjustBan, waiveBan } from '../actions/manage-ban';
import { restrictionSummaryLine } from '../domain/notices';

/**
 * Offer-rejection restrictions for one student, inside the admin's student
 * dialog.
 *
 * What each viewer gets comes from the server (`capabilities`) and is
 * enforced again by every action:
 *  - department admin (own students): "Record offer rejection & ban" on an
 *    active placement, the read-only policy count, and the history;
 *  - Super Admin: the history plus "Change count" and "Waive" per ban — no
 *    issue control in version 1.
 */
export function StudentBanPanel({
  studentId,
  studentName,
  onChanged,
}: {
  studentId: string;
  studentName: string;
  onChanged?: () => void;
}) {
  const { toast } = useToast();
  const [data, setData] = useState<StudentBansResult | null>(null);
  const [placements, setPlacements] = useState<PlacementView[]>([]);
  const [failed, setFailed] = useState(false);
  const [issuing, setIssuing] = useState<PlacementView | null>(null);
  const [managing, setManaging] = useState<{ ban: StudentBanView; mode: 'adjust' | 'waive' } | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([getStudentBans(studentId), getStudentPlacements(studentId)])
      .then(([bans, rows]) => {
        setData(bans);
        setPlacements(rows);
      })
      .catch(() => setFailed(true));
  }, [studentId]);

  useEffect(load, [load]);

  const changed = (message: string) => {
    toast({ title: message });
    load();
    onChanged?.();
  };

  if (failed) {
    return (
      <div className="card" style={{ padding: '10px 12px', fontSize: 12 }} role="alert">
        Application restrictions could not be loaded.{' '}
        <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
          Retry
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="card" style={{ padding: '10px 12px', fontSize: 12 }} aria-busy="true">
        Loading application restrictions…
      </div>
    );
  }

  const { capabilities, policy, bans } = data;
  const active = placements.filter((placement) => !placement.revokedAt);
  const allocating = bans.find((ban) => !ban.waived && !ban.allocationComplete);

  return (
    <div className="card" style={{ padding: '10px 12px', display: 'grid', gap: 8 }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
        Application restriction
      </div>

      {/* Read-only policy strip — never an editor here. */}
      {policy ? (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          Current offer-rejection ban: <strong>{policy.count}</strong> eligible drive{policy.count === 1 ? '' : 's'}. Set by
          the Super Admin
          {policy.updatedAt ? `, last changed ${new Date(policy.updatedAt).toLocaleDateString('en-IN')}` : ''}.
        </div>
      ) : (
        capabilities.canIssueBan && (
          <div style={{ fontSize: 12, color: 'var(--red)' }}>
            The ban policy could not be read, so a ban cannot be issued right now.
          </div>
        )
      )}

      {capabilities.canIssueBan && active.length > 0 && policy && (
        <div style={{ display: 'grid', gap: 6 }}>
          {active.map((placement) => {
            const blocked =
              active.length > 1
                ? 'The student holds more than one active placement; resolve each separately.'
                : allocating
                  ? 'A restriction is still being allocated. Ask the Super Admin to adjust it instead.'
                  : null;
            return (
              <div key={placement.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: 11, color: 'var(--red)', borderColor: 'var(--red)' }}
                  disabled={Boolean(blocked)}
                  onClick={() => setIssuing(placement)}
                >
                  Record offer rejection &amp; ban student — {placement.companyName}
                </button>
                {blocked && <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{blocked}</span>}
              </div>
            );
          })}
        </div>
      )}

      {bans.length === 0 && <div className="text-muted" style={{ fontSize: 12 }}>No offer-rejection restriction.</div>}

      {bans.map((ban) => (
        <BanHistory
          key={ban.banId}
          ban={ban}
          canAdjust={capabilities.canAdjustBan}
          canWaive={capabilities.canWaiveBan}
          onAdjust={() => setManaging({ ban, mode: 'adjust' })}
          onWaive={() => setManaging({ ban, mode: 'waive' })}
        />
      ))}

      {issuing && policy && (
        <IssueBanDialog
          placement={issuing}
          studentName={studentName}
          policy={policy}
          onClose={() => setIssuing(null)}
          onIssued={(message) => {
            setIssuing(null);
            changed(message);
          }}
        />
      )}

      {managing && (
        <ManageBanDialog
          ban={managing.ban}
          mode={managing.mode}
          onClose={() => setManaging(null)}
          onDone={(message) => {
            setManaging(null);
            changed(message);
          }}
        />
      )}
    </div>
  );
}

function BanHistory({
  ban,
  canAdjust,
  canWaive,
  onAdjust,
  onWaive,
}: {
  ban: StudentBanView;
  canAdjust: boolean;
  canWaive: boolean;
  onAdjust: () => void;
  onWaive: () => void;
}) {
  const date = (value: Date) => new Date(value).toLocaleDateString('en-IN');
  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'grid', gap: 6, fontSize: 12 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 13 }}>
          Offer rejected — {ban.companyName} ({ban.roleName})
        </strong>
        <span className={`badge ${ban.waived ? 'badge-gray' : ban.target === 0 ? 'badge-gray' : 'badge-amber'}`} style={{ fontSize: 10 }}>
          {ban.waived ? 'Waived' : ban.allocationComplete ? 'Assigned' : 'Allocating'}
        </span>
      </div>
      <div className="text-muted">
        Issued {date(ban.createdAt)} by {ban.issuedBy ?? 'a former admin'} ({ban.departmentCode}) · policy count at issue:{' '}
        {ban.originalTargetCount}
        {ban.target !== ban.originalTargetCount ? ` · current count: ${ban.target}` : ''} · reason: {ban.reason}
      </div>
      {!ban.waived && <div>{restrictionSummaryLine(ban)}</div>}

      {ban.opportunities.length > 0 && (
        <ol style={{ margin: 0, paddingLeft: 18 }}>
          {ban.opportunities.map((opportunity) => (
            <li key={opportunity.sequence} style={{ color: opportunity.restricted ? undefined : 'var(--text-secondary)' }}>
              {opportunity.companyName} — {opportunity.roleName}{' '}
              <span className="text-muted">
                ({opportunity.restricted ? 'restricted' : 'available'}, counted {date(opportunity.discoveredAt)})
              </span>
            </li>
          ))}
        </ol>
      )}

      {ban.adjustments.map((adjustment, index) => (
        <div key={index} className="text-muted">
          {date(adjustment.createdAt)} ·{' '}
          {adjustment.action === 'WAIVE'
            ? `Waived by ${adjustment.actor ?? 'the Super Admin'}`
            : `Count ${adjustment.previousTarget} → ${adjustment.newTarget} by ${adjustment.actor ?? 'the Super Admin'}`}
          : {adjustment.reason}
        </div>
      ))}

      {!ban.waived && (canAdjust || canWaive) && (
        <div style={{ display: 'flex', gap: 6 }}>
          {canAdjust && (
            <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 11 }} onClick={onAdjust}>
              Change count
            </button>
          )}
          {canWaive && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ fontSize: 11, color: 'var(--red)' }}
              onClick={onWaive}
            >
              Waive restriction
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function newOperationKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function IssueBanDialog({
  placement,
  studentName,
  policy,
  onClose,
  onIssued,
}: {
  placement: PlacementView;
  studentName: string;
  policy: { count: number; version: number };
  onClose: () => void;
  onIssued: (message: string) => void;
}) {
  const reasonId = useId();
  const errorId = useId();
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [shownPolicy, setShownPolicy] = useState(policy);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // One key per dialog: a retry after a network failure is recognised.
  const operationKey = useRef(newOperationKey());

  const submit = () =>
    startTransition(async () => {
      setError(null);
      const result = await rejectOfferAndBan({
        placementId: placement.id,
        reason,
        policyVersion: shownPolicy.version,
        operationKey: operationKey.current,
      });
      if (result.success) {
        onIssued(
          result.reconciliationPending
            ? 'Ban recorded; eligible-drive allocation pending'
            : result.targetCount === 0
              ? 'Offer rejection recorded (no restriction under the current policy)'
              : `Ban recorded: next ${result.targetCount} eligible drive${result.targetCount === 1 ? '' : 's'} restricted`
        );
        return;
      }
      if (result.code === 'POLICY_CHANGED' && result.policy) {
        // Show the new count, keep the reason, and ask again.
        setShownPolicy(result.policy);
        setConfirmed(false);
      }
      const others = result.otherPlacements?.map((other) => `${other.companyName} (${other.roleName})`).join(', ');
      setError(others ? `${result.error} Active: ${others}.` : result.error);
    });

  const count = shownPolicy.count;
  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record offer rejection &amp; ban student</DialogTitle>
          <DialogDescription>
            {studentName} — {placement.companyName}, {placement.roleName}
          </DialogDescription>
        </DialogHeader>

        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          <div className="card" style={{ padding: '8px 10px', background: 'var(--amber-light)' }}>
            Policy set by the Super Admin: <strong>{count}</strong> eligible drive{count === 1 ? '' : 's'}.
            <br />
            {count === 0
              ? 'The placement is withdrawn and the student returns to unplaced, with no application restriction.'
              : `The student returns to unplaced; their next ${count} qualifying opportunit${count === 1 ? 'y is' : 'ies are'} restricted; notifications continue. Opportunities are counted in the order departments publish them.`}
          </div>

          <div className="field">
            <label htmlFor={reasonId}>Reason the offer was rejected *</label>
            <textarea
              id={reasonId}
              rows={3}
              maxLength={1000}
              value={reason}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12 }}>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            I confirm the student rejected this offer. This withdraws the placement and cannot be undone by me; only the
            Super Admin can change or waive the restriction.
          </label>

          {error && (
            <div id={errorId} role="alert" style={{ color: 'var(--red)', fontSize: 12 }}>
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={submit}
            disabled={isPending || !confirmed || reason.trim().length < 5}
          >
            {isPending ? 'Saving…' : 'Confirm offer rejection & apply ban'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ManageBanDialog({
  ban,
  mode,
  onClose,
  onDone,
}: {
  ban: StudentBanView;
  mode: 'adjust' | 'waive';
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const reasonId = useId();
  const countId = useId();
  const [reason, setReason] = useState('');
  const [target, setTarget] = useState(String(ban.target));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const newTarget = Number(target);
  const validCount = target.trim() !== '' && Number.isInteger(newTarget) && newTarget >= 0 && newTarget <= 100;
  const increase = validCount && newTarget > ban.target;
  const blockedIncrease = increase && ban.admissionBegun;

  const submit = () =>
    startTransition(async () => {
      setError(null);
      const result =
        mode === 'waive'
          ? await waiveBan({ banId: ban.banId, reason, expectedVersion: ban.version })
          : await adjustBan({ banId: ban.banId, newTarget, reason, expectedVersion: ban.version });
      if (result.success) onDone(mode === 'waive' ? 'Restriction waived' : 'Restriction count changed');
      else setError(result.error);
    });

  const restricted = ban.opportunities.filter((opportunity) => opportunity.restricted);
  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === 'waive' ? 'Waive restriction' : 'Change restriction count'}</DialogTitle>
          <DialogDescription>
            Offer rejected — {ban.companyName}. This is an exception for this student only; the institution policy is not
            changed.
          </DialogDescription>
        </DialogHeader>

        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          {mode === 'adjust' ? (
            <>
              <div className="field">
                <label htmlFor={countId}>
                  New count (currently {ban.target}; {ban.assigned} assigned)
                </label>
                <input
                  id={countId}
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                />
              </div>
              <div className="text-muted" style={{ fontSize: 12 }}>
                {!validCount
                  ? 'Enter a whole number from 0 to 100.'
                  : blockedIncrease
                    ? 'Cannot increase: the student has already been admitted to a later drive, which is never taken back.'
                    : newTarget < ban.target
                      ? `Opportunities above ${newTarget} become available if the student is otherwise eligible.`
                      : increase
                        ? `${newTarget - ban.target} more future opportunit${newTarget - ban.target === 1 ? 'y' : 'ies'} will be restricted. Nothing already admitted is affected.`
                        : 'No change.'}
              </div>
            </>
          ) : (
            <div className="text-muted" style={{ fontSize: 12 }}>
              {restricted.length > 0
                ? `Releases ${restricted.length} restricted drive${restricted.length === 1 ? '' : 's'}: ${restricted
                    .map((opportunity) => opportunity.companyName)
                    .join(', ')}. The rejection record and history are kept.`
                : 'No drive has been restricted yet. The rejection record and history are kept.'}
            </div>
          )}

          <div className="field">
            <label htmlFor={reasonId}>Reason *</label>
            <textarea
              id={reasonId}
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          {error && (
            <div role="alert" style={{ color: 'var(--red)', fontSize: 12 }}>
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={submit}
            disabled={
              isPending ||
              reason.trim().length < 5 ||
              (mode === 'adjust' && (!validCount || blockedIncrease || newTarget === ban.target))
            }
          >
            {isPending ? 'Saving…' : mode === 'waive' ? 'Waive restriction' : 'Save count'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
