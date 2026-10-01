import { readPackagePolicy } from '@/features/package-policy/queries/policy';
import { PackagePolicyCard } from '@/features/package-policy/components/package-policy-card';
import { DrivePackageReview } from '@/features/package-policy/components/drive-package-review';
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getInstitutionSettings } from "@/features/settings/queries/get-settings";
import { getMyMutedEvents } from "@/features/notifications/actions/set-notification-preference";
import { InstitutionSettingsClient } from "@/features/settings/components/institution-settings-client";
import { toStageDrafts } from "@/features/recruitment/domain/stage-drafts";
import { institutionDefaultStages } from "@/features/settings/domain/default-pipeline";
import { readBanPolicy } from "@/features/student-bans/queries/ban-policy";
import { BanPolicyCard } from "@/features/student-bans/components/ban-policy-card";

export const dynamic = "force-dynamic";

/**
 * The institution's configuration. Every setting here is one the application
 * reads; the screen says which and when.
 */
export default async function InstitutionSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const { section } = await searchParams;
  const superAdmin = await requireSuperAdmin();

  const [settings, mutedEvents, departments, activeAdmins, invitedAdmins, students, drives, banPolicy] =
    await Promise.all([
      getInstitutionSettings(),
      getMyMutedEvents(),
      prisma.department.count(),
      prisma.departmentAdmin.count({ where: { status: "ACTIVE" } }),
      prisma.adminInvitation.count({ where: { status: "INVITED" } }),
      prisma.student.count({ where: { isPending: false } }),
      prisma.drive.count(),
      readBanPolicy(),
    ]);

  const stages = institutionDefaultStages(settings.defaultPipelineStages);

  const packagePolicy = await readPackagePolicy();
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          Settings
        </h1>
        <p className="text-secondary" style={{ fontSize: 13, margin: "4px 0 0" }}>
          Institution-wide configuration. Eligibility for new applications follows
          current policies. Submitted applications and placement history are preserved.
        </p>
      </div>

      {/* Section navigation comes first; the policy cards and the package
          review are sections of it (UI audit F16). The review table loads
          when its section is opened. */}
      <InstitutionSettingsClient
        initialSection={section}
        policies={
          <>
            <BanPolicyCard policy={banPolicy} />
            <PackagePolicyCard policy={packagePolicy} editable />
          </>
        }
        packageReview={<DrivePackageReview />}
        superAdmin={{ name: superAdmin.name, email: superAdmin.email }}
        settings={settings}
        mutedEvents={mutedEvents}
        stats={{ departments, activeAdmins, invitedAdmins, students, drives }}
        defaultStages={toStageDrafts(stages)}
      />
    </div>
  );
}
