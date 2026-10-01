import { restrictionBadge } from '../domain/notices';

/**
 * Shown in place of an Apply control when an offer-rejection ban restricts a
 * drive. The drive stays fully viewable; only applying is withheld, and the
 * server refuses it again inside the application transaction.
 */
export function RestrictionNote({
  restriction,
  compact = false,
}: {
  restriction: { sequence: number; target: number };
  compact?: boolean;
}) {
  return (
    <span
      role="note"
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        gap: 2,
        padding: compact ? '4px 10px' : '10px 12px',
        borderRadius: compact ? 'var(--radius-pill)' : 8,
        background: 'var(--amber-light)',
        color: 'var(--amber)',
        fontSize: compact ? 11 : 13,
        fontWeight: 600,
        lineHeight: 1.35,
      }}
    >
      <span>Eligible — {restrictionBadge(restriction).replace(/^Application/, 'application')}</span>
      {!compact && (
        <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
          After declining a placement offer you cannot apply to your next {restriction.target} eligible
          drive{restriction.target === 1 ? '' : 's'}. You can still read this drive and receive its
          updates; later eligible drives are open to you as usual.
        </span>
      )}
    </span>
  );
}
