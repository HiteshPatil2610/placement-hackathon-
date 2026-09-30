import Link from "next/link";
import { redirect } from "next/navigation";
import { requireDepartmentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDepartmentCentralDrive } from "@/features/drives/queries/get-department-central-drives";
import { DepartmentDriveConfigPanel } from "@/features/drives/components/department-drive-config-panel";
import { DepartmentDriveLifecyclePanel } from "@/features/drives/components/department-drive-lifecycle-panel";
import { DriveWorkspaceHeader } from "@/features/drives/components/workspace/drive-workspace-header";
import { driveDashboardStatus } from "@/features/drives/domain/drive-dashboard-status";
import {
  DEPARTMENT_DRIVE_STEPS,
  type DepartmentDriveStepId,
} from "@/features/drives/domain/department-drive-readiness";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { getRecruitmentProgress } from "@/features/drives/queries/recruitment-progress";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}

/**
 * The drive configuration workspace: one drive, one step at a time.
 *
 * A Super Admin drive is configured here by the department it is assigned to
 * — the seven steps, saved as a draft at any point, published when the
 * server's readiness says so. A department's own drive is edited with the
 * drive form it was posted with, so it is sent there.
 *
 * Only this drive's configuration is loaded, and only for this department;
 * every save and the publish re-check everything on the server.
 */
export default async function ConfigureDrivePage({ params, searchParams }: PageProps) {
  const { id: driveId } = await params;
  const { step } = await searchParams;
  const { department } = await requireDepartmentAdmin();

  const own = await prisma.drive.findFirst({
    where: { id: driveId, isCentralDrive: false, departmentId: department.id },
    select: { id: true },
  });
  if (own) redirect(`/admin-dashboard/drives/${driveId}/edit`);

  const result = await getDepartmentCentralDrive(driveId);
  if (!result) {
    // Not found and not yours read the same.
    return (
      <PermissionDenied
        message="This drive is not assigned to your department."
        backHref="/admin-dashboard/drives"
        backLabel="Back to Drives"
      />
    );
  }

  const { drive, departmentCodesById, batchYears } = result;
  const initialStep = DEPARTMENT_DRIVE_STEPS.some((entry) => entry.id === step)
    ? (step as DepartmentDriveStepId)
    : null;
  const lifecycle = drive.config?.status ?? "ASSIGNED";
  const progress =
    lifecycle === "ASSIGNED" || lifecycle === "CONFIGURED"
      ? null
      : ((await getRecruitmentProgress(department.id, [driveId]))[driveId] ?? null);
  const status = driveDashboardStatus({
    status: lifecycle,
    ready: drive.readiness.ready,
    deadlineOpen: new Date(drive.resolved.applicationDeadline).getTime() >= Date.now(),
    progress,
  });
  const published = drive.readiness.published;

  return (
    <div style={{ maxWidth: 1360, margin: "0 auto" }}>
      <DriveWorkspaceHeader
        companyName={drive.companyName}
        roleName={drive.resolved.roleName}
        kind="CENTRAL"
        departmentCode={department.code}
        status={status}
        stageName={progress?.frontier?.name ?? null}
        selectedCount={progress?.selected ?? 0}
        savedAt={drive.config?.updatedAt ?? null}
        savedLabel={lifecycle === "ASSIGNED" ? "Received" : "Last saved"}
        actions={
          <>
            <Link href={`/admin-dashboard/drives/${driveId}`} className="btn btn-outline btn-sm">
              View Drive
            </Link>
            {published && (
              <Link href={`/admin-dashboard/drives/${driveId}?tab=applications`} className="btn btn-outline btn-sm">
                Applications
              </Link>
            )}
          </>
        }
      />

      {drive.config && (
        <div style={{ marginBottom: 20, marginTop: -4 }}>
          <DepartmentDriveLifecyclePanel
            driveId={drive.id}
            status={drive.config.status}
            publishedAt={drive.config.publishedAt}
            cancellationReason={drive.config.cancellationReason}
          />
        </div>
      )}

      <DepartmentDriveConfigPanel
        key={drive.id}
        drive={drive}
        departmentCodesById={departmentCodesById}
        departmentCode={department.code}
        batchYears={batchYears}
        initialStep={initialStep}
      />
    </div>
  );
}
