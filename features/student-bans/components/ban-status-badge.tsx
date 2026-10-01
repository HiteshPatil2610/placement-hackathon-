import type { RosterRestriction } from '../domain/ban-policy';

/**
 * A roster's offer-rejection badge — separate from Placed/Unplaced, which it
 * never replaces. States and counts come from the server.
 */
export function BanStatusBadge({ restriction }: { restriction: RosterRestriction | null }) {
  if (!restriction) return <span className="text-muted" style={{ fontSize: 11 }}>—</span>;
  if (restriction.state === 'waived') {
    return <span className="badge badge-gray" style={{ fontSize: 10 }}>Waived</span>;
  }
  const label =
    restriction.state === 'allocating'
      ? `Restricted ${restriction.assigned}/${restriction.target} · ${restriction.remaining} to go`
      : `Restricted ${restriction.assigned}/${restriction.target}`;
  return (
    <span className="badge badge-amber" style={{ fontSize: 10 }} title="Offer-rejection application restriction">
      {label}
    </span>
  );
}

export const RESTRICTION_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'allocating', label: 'Allocating restriction' },
  { value: 'assigned', label: 'Assigned restricted drives' },
  { value: 'waived', label: 'Waived' },
] as const;
