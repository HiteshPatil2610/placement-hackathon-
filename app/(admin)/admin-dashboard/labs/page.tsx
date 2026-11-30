import { requireDepartmentAdmin } from '@/lib/auth';
import { LabsHub } from '@/features/roadmap/components/labs-hub';
import { LABS } from '@/features/roadmap/labs';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Labs — CampusHire' };

/** Labs: every roadmap preview for this role, in one place (features/roadmap/labs.ts). */
export default async function LabsPage() {
  await requireDepartmentAdmin();
  return <LabsHub sections={LABS.admin} />;
}
