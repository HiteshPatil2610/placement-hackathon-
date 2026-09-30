"use server";

import { requireDepartmentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getDepartmentBatchYears,
  type DepartmentBatchYear,
} from "@/features/students/queries/department-batch-years";
import {
  eligibleDepartmentLinksInclude,
  type HasEligibleDepartmentLinks,
} from "../utils/eligible-departments";
import { serializePackageOffered, type WithSerializedPackage } from "../utils/serialize-drive";
import type { Drive, DriveDepartmentConfig, DriveEligibilityRule, Prisma } from "@prisma/client";
import {
  resolveDepartmentApplicationForm,
  resolveDepartmentDrive,
  resolveDepartmentDriveWithRules,
  type ResolvedDepartmentDrive,
} from "../domain/resolve-department-drive";
import {
  departmentDriveReadiness,
  type DepartmentDriveReadiness,
} from "../domain/department-drive-readiness";
import { normalizeEditableFields, type DepartmentEditableField } from "../domain/drive-lifecycle";
import { initialDepartmentPipeline } from "@/features/recruitment/domain/master-pipeline";
import type { NormalizedStage } from "@/features/recruitment/domain/pipeline";
import type {
  ApplicationFieldConfig,
  ApplicationFormOrigin,
} from "../domain/application-form";

export type DepartmentCentralDrive = WithSerializedPackage<Drive> & HasEligibleDepartmentLinks & {
  /** The master's default eligibility rules. */
  eligibilityRules: DriveEligibilityRule[];
  /**
   * This department's own instance of the drive, with its own rules. Other
   * departments' instances are never loaded here.
   */
  config: (DriveDepartmentConfig & { eligibilityRules: DriveEligibilityRule[] }) | null;
  /**
   * The drive exactly as this department's students see it: the master with
   * this department's overrides applied. The top-level fields stay the raw
   * master values, so the admin UI can show what is inherited and what this
   * department has changed side by side.
   */
  resolved: WithSerializedPackage<ResolvedDepartmentDrive<Drive>>;
  /** Applications from this department's students only. */
  departmentApplicantCount: number;
  /**
   * This department's application form as its students get it today, and
   * where it came from — its own rows, the master's, or the catalog default.
   */
  applicationForm: ApplicationFieldConfig[];
  applicationFormOrigin: ApplicationFormOrigin;
  /**
   * The master fields the Super Admin lets this department override. Every
   * other content field is locked to the master's value (and refused by
   * `saveDriveDepartmentConfig` whatever the form sends).
   */
  editableFields: DepartmentEditableField[];
  /**
   * How far the saved configuration has got, step by step, and whether it
   * can be published — the same function `publishDepartmentDrive` runs.
   */
  readiness: DepartmentDriveReadiness;
  /** The recruitment stages this department drive runs, for review. */
  pipeline: {
    /** Null until the drive has its own pipeline (it starts from the master's). */
    version: number | null;
    stages: NormalizedStage[];
    /** Changes go to the Super Admin (always, for a Super Admin drive). */
    requiresApproval: boolean;
    pending: { reason: string; createdAt: Date } | null;
  };
};

export interface DepartmentCentralDriveResult {
  drive: DepartmentCentralDrive;
  departmentCodesById: Record<string, string>;
  /** Batch years this department's students have — the batch picker's options. */
  batchYears: DepartmentBatchYear[];
}

/** Everything the configuration workspace reads, and nothing of other departments. */
function centralDriveInclude(departmentId: string) {
  return {
    // The master's default rules, and this department's instance with its own
    // rules — never another department's.
    eligibilityRules: true,
    formFields: true,
    departmentConfigs: {
      where: { departmentId },
      include: {
        eligibilityRules: true,
        formFields: true,
        pipelineVersions: {
          where: { status: "ACTIVE" as const },
          include: { stages: { orderBy: { sortOrder: "asc" as const } } },
        },
        pipelineRequests: {
          where: { status: "PENDING" as const },
          select: { reason: true, createdAt: true },
        },
      },
    },
    _count: {
      select: {
        applications: {
          where: { student: { departmentId } },
        },
      },
    },
    ...eligibleDepartmentLinksInclude,
  } satisfies Prisma.DriveInclude;
}

type CentralDriveRow = Prisma.DriveGetPayload<{ include: ReturnType<typeof centralDriveInclude> }>;

/**
 * Central drives assigned to this department — the Super Admin's drives only.
 * Scope first, so no caller-supplied filter can widen it.
 */
function assignedCentralWhere(departmentId: string, ids: string[]): Prisma.DriveWhereInput {
  return {
    AND: [
      { isCentralDrive: true, eligibleDepartmentLinks: { some: { departmentId } } },
      { id: { in: ids } },
    ],
  };
}

function toDepartmentCentralDrive(row: CentralDriveRow, departmentId: string): DepartmentCentralDrive {
  const { departmentConfigs, _count, formFields, ...drive } = row;
  const instance = departmentConfigs[0] ?? null;
  const activePipeline = instance?.pipelineVersions[0] ?? null;
  const pipelineStages = activePipeline?.stages ?? initialDepartmentPipeline(drive, instance);
  const { eligibleDepartmentLinks, ...master } = drive;
  void eligibleDepartmentLinks;
  const form = resolveDepartmentApplicationForm(
    { formFields, applicationFields: drive.applicationFields },
    instance
  );

  // The raw form rows stay on the server; the client gets the resolved form.
  let config: DepartmentCentralDrive["config"] = null;
  if (instance) {
    const {
      formFields: instanceRows,
      pipelineVersions: versions,
      pipelineRequests: requests,
      ...rest
    } = instance;
    void instanceRows;
    void versions;
    void requests;
    config = rest;
  }

  const readiness = departmentDriveReadiness({
    now: new Date(),
    master: drive,
    assigned: drive.eligibleDepartmentLinks.some((link) => link.departmentId === departmentId),
    instance,
    resolved: resolveDepartmentDriveWithRules(drive, instance),
    form: form.fields,
    pipelineStages,
  });

  return {
    ...serializePackageOffered(drive),
    config,
    resolved: serializePackageOffered(resolveDepartmentDrive(master, config)),
    departmentApplicantCount: _count.applications,
    applicationForm: form.fields,
    applicationFormOrigin: form.origin,
    editableFields: normalizeEditableFields(drive.departmentEditableFields),
    readiness,
    pipeline: {
      version: activePipeline?.version ?? null,
      stages: pipelineStages.map((stage) => ({
        name: stage.name,
        stageType: stage.stageType,
        sortOrder: stage.sortOrder,
        description: stage.description,
        instructions: stage.instructions,
        visibleToStudents: stage.visibleToStudents,
        scheduledAt: stage.scheduledAt,
        location: stage.location,
        isEnabled: stage.isEnabled,
      })),
      requiresApproval: drive.isCentralDrive || Boolean(instance?.lockedAt),
      pending: instance?.pipelineRequests[0] ?? null,
    },
  };
}

/**
 * One central drive (posted by the Super Admin) assigned to the calling
 * admin's department, with that department's own configuration — what the
 * configuration workspace opens. Null when the drive does not exist, is not
 * central, or is not assigned here: "not found" and "not yours" read the same.
 *
 * Authorization: DEPT_ADMIN only, scoped to their own department.
 */
export async function getDepartmentCentralDrive(
  driveId: string
): Promise<DepartmentCentralDriveResult | null> {
  const { department } = await requireDepartmentAdmin();
  if (typeof driveId !== "string" || driveId.length === 0) return null;

  const [row, departments, batchYears] = await Promise.all([
    prisma.drive.findFirst({
      where: assignedCentralWhere(department.id, [driveId]),
      include: centralDriveInclude(department.id),
    }),
    prisma.department.findMany({ select: { id: true, code: true } }),
    getDepartmentBatchYears(department.id),
  ]);
  if (!row) return null;

  return {
    drive: toDepartmentCentralDrive(row, department.id),
    departmentCodesById: Object.fromEntries(departments.map((dept) => [dept.id, dept.code])),
    batchYears,
  };
}

/** How many drives one readiness lookup may cover — a dashboard page is 20. */
const READINESS_BATCH_LIMIT = 50;

/**
 * Publish readiness for a handful of this department's central drives, in one
 * batched query — the dashboard asks only for the unpublished rows on the
 * page it shows. The same `departmentDriveReadiness` the wizard and
 * `publishDepartmentDrive` run, so the list can never claim a drive is ready
 * when publishing would refuse it. Ids not assigned here are simply absent.
 *
 * Authorization: DEPT_ADMIN only, scoped to their own department.
 */
export async function getDepartmentDriveReadiness(
  driveIds: string[]
): Promise<Record<string, DepartmentDriveReadiness>> {
  const { department } = await requireDepartmentAdmin();
  const ids = Array.isArray(driveIds)
    ? driveIds.filter((id): id is string => typeof id === "string" && id.length > 0).slice(0, READINESS_BATCH_LIMIT)
    : [];
  if (ids.length === 0) return {};

  const rows = await prisma.drive.findMany({
    where: assignedCentralWhere(department.id, ids),
    include: centralDriveInclude(department.id),
  });

  return Object.fromEntries(
    rows.map((row) => [row.id, toDepartmentCentralDrive(row, department.id).readiness])
  );
}
