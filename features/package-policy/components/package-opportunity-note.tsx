import { packageReason, type PackageDecision } from '../domain/package-policy';

export function PackageOpportunityNote({ decision }: { decision?: PackageDecision | null }) {
  if (!decision?.placed) return null;
  return <p className="text-secondary" style={{ fontSize: 12 }}>
    {packageReason(decision)}
  </p>;
}
