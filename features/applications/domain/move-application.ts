import { revalidatePath } from "next/cache";
import { admittedSelection } from '@/features/package-policy/domain/package-policy';
import { lockPackagePolicy } from '@/features/package-policy/queries/package-decisions';
import { lockStudent } from "@/features/student-bans/domain/locks";
import type { User, Department } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthorizationError } from "@/lib/auth";
import {
  createAuditLog,
  createAuditLogInTransaction,
  AuditAction,
  AuditEntityType,
} from "@/lib/audit";
import { deliverNotification } from "@/lib/notifications";
import { applicationMoveEvent } from "@/features/notifications/domain/application-event";
import { STATUS_LABELS } from "../utils/application-progress";
import { resolveDepartmentDriveWithRules } from "@/features/drives/domain/resolve-department-drive";
import { evaluateStudentForDrive } from "@/features/drives/queries/drive-eligibility";
import { ACTIVE_PLACEMENTS_SELECT } from "@/features/students/utils/placement-status";
import { SEMESTER_MARKS_SELECT } from "@/features/drives/domain/eligibility-evaluator";
import {
  legacyStageFor,
  validatePipelineTransition,
} from "@/features/recruitment/domain/pipeline";

/**
 * Moving one application to a stage of its drive's pipeline — the single
 * implementation behind both `updateApplicationStage` and the bulk action.
 *
 * Callers authenticate (a department admin) and validate the input's shape;
 * everything that decides whether the move is *allowed* is here, so a move in
 * a batch is judged exactly like a move on its own:
 *
 *  - the applicant belongs to the admin's department, and the admin runs the
 *    drive (otherwise an AuthorizationError — the caller decides how to
 *    report it)
 *  - the drive has not been cancelled
 *  - the target stage belongs to this department's instance of the drive and
 *    to its active pipeline version, and the transition is legal
 *    (`validatePipelineTransition`)
 *
 * With `dryRun` it stops after those checks and writes nothing — the
 * validation pass of a bulk move.
 *
 * Selecting (status SELECTED) creates the student's placement in the same
 * transaction; every move is recorded in `ApplicationStageEvent`.
 */

export type MoveApplicationResult =
  | { success: true }
  | { success: false; error: string };

export interface MoveApplicationInput {
  applicationId: string;
  expectedVersion: number;
  stageId: string;
  status: "IN_PROGRESS" | "SELECTED" | "REJECTED";
  note?: string;
  /**
   * The promotion this move is part of (`StagePromotion`), already written by
   * the promote action for this target stage, and the line of its details the
   * student's notification carries.
   */
  promotion?: { id: string; toStageId: string; summary: string | null };
}

export interface MoveApplicationOptions {
  /** Check only; write nothing and notify nobody. */
  dryRun?: boolean;
  /** Skip the per-move path revalidation (a bulk move revalidates once). */
  revalidate?: boolean;
}

export async function moveApplication(
  actor: { user: Pick<User, "id">; department: Pick<Department, "id"> },
  input: MoveApplicationInput,
  options: MoveApplicationOptions = {}
): Promise<MoveApplicationResult> {
  const { user, department } = actor;
  const { applicationId, stageId, status, note, promotion, expectedVersion } = input;

  const application = await prisma.driveApplication.findUnique({
    where: { id: applicationId },
    include: {
      snapshot: { select: { origin: true, payload: true } },
      student: { select: { id: true, departmentId: true, userId: true } },
      currentStage: { select: { id: true, name: true, pipelineVersionId: true, stageType: true } },
      drive: {
        select: {
          id: true,
          companyName: true,
          roleName: true,
          packageOffered: true,
          packageDisplay: true,
          departmentId: true,
          isCentralDrive: true,
          lifecycleStatus: true,
          eligibleDepartmentLinks: {
            where: { departmentId: department.id },
            select: { departmentId: true },
          },
          // The applicant is in this admin's department (checked below), so
          // this department's instance is the one the student applied to.
          departmentConfigs: {
            where: { departmentId: department.id },
            select: { id: true, roleName: true, status: true },
          },
        },
      },
    },
  });

  if (!application) {
    return { success: false, error: "Application not found." };
  }
  // The applicant must be one of this admin's own students. This alone is
  // the department-scoping guarantee — it holds for central drives too.
  if (application.student.departmentId !== department.id) {
    throw new AuthorizationError("You do not have permission to update this application");
  }

  // And the admin must actually run this drive.
  const ownsDrive = application.drive.departmentId === department.id;
  const runsCentralDrive =
    application.drive.isCentralDrive && application.drive.eligibleDepartmentLinks.length > 0;

  if (!ownsDrive && !runsCentralDrive) {
    throw new AuthorizationError(
      "You do not have permission to update applications for this drive"
    );
  }
  if (application.transitionVersion !== expectedVersion) {
    return { success: false, error: "Application changed. Reload before updating." };
  }

  // This department's instance of the drive — the pipeline the applicant is
  // recruited through.
  const instance = application.drive.departmentConfigs[0];
  if (!instance) {
    return { success: false, error: "This drive has no recruitment pipeline for your department." };
  }

  // A cancelled drive is not going to happen: its applications stay exactly
  // as they were when it was cancelled.
  if (instance.status === "CANCELLED" || application.drive.lifecycleStatus === "CANCELLED") {
    return {
      success: false,
      error: "This drive has been cancelled, so its applications no longer move.",
    };
  }

  // The target stage, and proof it belongs to this instance's pipeline.
  const target = await prisma.recruitmentStage.findUnique({
    where: { id: stageId },
    select: {
      id: true,
      name: true,
      stageType: true,
      isEnabled: true,
      pipelineVersionId: true,
      pipelineVersion: { select: { driveDepartmentConfigId: true, version: true } },
    },
  });
  if (!target || target.pipelineVersion.driveDepartmentConfigId !== instance.id) {
    return { success: false, error: "That stage is not part of this drive's recruitment pipeline." };
  }

  const active = await prisma.recruitmentPipelineVersion.findFirst({
    where: { driveDepartmentConfigId: instance.id, status: "ACTIVE" },
    select: { id: true },
  });
  if (!active) {
    return { success: false, error: "This drive has no recruitment pipeline for your department." };
  }

  const transition = validatePipelineTransition({
    currentStatus: application.status,
    currentStage: application.currentStage,
    target,
    activeVersionId: active.id,
    nextStatus: status,
  });

  if (!transition.valid) {
    return { success: false, error: transition.error };
  }
  // A provisional application may progress through recruitment, but selection
  // requires the exact current academic version to have been attested by an
  // authorized department admin. Recheck current rules before placement.
  let confirmedAcademicId: string | null = null;
  let confirmedVersion: number | null = null;
  if (status === "SELECTED") {
    const student = await prisma.student.findUnique({
      where: { id: application.student.id },
      include: {
        academic: true,
        skills: { select: { skillName: true } },
        placements: ACTIVE_PLACEMENTS_SELECT,
        semesterMarks: SEMESTER_MARKS_SELECT,
      },
    });
    const master = await prisma.drive.findUnique({
      where: { id: application.drive.id },
      include: {
        eligibilityRules: true,
        eligibleDepartmentLinks: true,
        departmentConfigs: {
          where: { departmentId: department.id },
          include: { eligibilityRules: true },
        },
      },
    });
    if (!student?.academic || !master || !master.departmentConfigs[0]) {
      return { success: false, error: "Current academic eligibility could not be confirmed." };
    }
    const academic = student.academic;
    if (academic.verificationStatus !== "VERIFIED" || academic.dataSource !== "ADMIN_ATTESTATION" || academic.verifiedVersion !== academic.version) {
      return { success: false, error: "Verify the student's current academic record before selection." };
    }
    const resolved = resolveDepartmentDriveWithRules(master, master.departmentConfigs[0]);
    if (!evaluateStudentForDrive(student, resolved, { admittedApplication: admittedSelection(application.snapshot) }).eligible) {
      return { success: false, error: "The student no longer meets this drive's eligibility rules." };
    }
    confirmedAcademicId = academic.id;
    confirmedVersion = academic.version;
  }

  if (options.dryRun) {
    return { success: true };
  }

  // A promotion's details belong to the stage they were written for.
  if (promotion && promotion.toStageId !== target.id) {
    return { success: false, error: "Those details were written for a different stage." };
  }

  // Dual-written for everything that still reads the four-step enum.
  const stage = legacyStageFor(target.stageType);

  // The role this student applied for — their department's override if it
  // set one, otherwise the master's.
  const roleName = instance.roleName ?? application.drive.roleName;
  const now = new Date();

  // The stage change and, on selection, the placement it creates — together.
  const committed = await prisma.$transaction(async (tx) => {
    let selectedDrive = application.drive;
    if (status === 'SELECTED') {
      await lockPackagePolicy(tx);
      await lockStudent(tx, application.student.id);
      await tx.$queryRaw`SELECT id FROM "Drive" WHERE id = ${application.drive.id} FOR SHARE`;
      const current = await tx.drive.findUnique({ where: { id: application.drive.id }, select: {
        companyName: true, roleName: true, packageOffered: true, packageDisplay: true,
      } });
      if (!current) return false;
      selectedDrive = { ...application.drive, ...current };
    }
    const claim = await tx.driveApplication.updateMany({
      where: {
        id: applicationId,
        transitionVersion: expectedVersion,
        status: application.status,
        currentStageId: application.currentStage?.id ?? null,
      },
      data: {
        currentStageId: target.id,
        stage,
        status,
        transitionVersion: { increment: 1 },
        stageUpdatedAt: now,
        stageUpdatedById: user.id,
      },
    });
    if (claim.count !== 1) return false;
    if (status === "SELECTED") {
      // The conditional write locks the verified row until placement commits.
      // A concurrent student edit invalidates verification before this can
      // succeed, or waits until after the verified selection is recorded.
      const guard = await tx.studentAcademic.updateMany({
        where: {
          id: confirmedAcademicId!,
          version: confirmedVersion!,
          verifiedVersion: confirmedVersion!,
          verificationStatus: "VERIFIED",
          dataSource: "ADMIN_ATTESTATION",
        },
        data: { version: confirmedVersion! },
      });
      if (guard.count !== 1) throw new Error("Academic record changed during selection.");
    }
    // The move, in the history, under the version it happened in.
    const stageEvent = await tx.applicationStageEvent.create({
      data: {
        applicationId,
        pipelineVersionId: target.pipelineVersionId,
        fromStageId: application.currentStage?.id ?? null,
        toStageId: target.id,
        fromStatus: application.status,
        toStatus: status,
        actorId: user.id,
        note: note || null,
        // Written only by a promotion, so a plain move never touches it.
        ...(promotion ? { promotionId: promotion.id } : {}),
      },
    });

    // Tell the student, in the same transaction as the move: the move and the
    // notification exist together or not at all. Keyed by the history row, so
    // a retried transaction cannot notify twice. A pending (bulk-imported)
    // student has no account yet, so there is nobody to tell.
    if (application.student.userId) {
      await deliverNotification(tx, {
        event: applicationMoveEvent({
          fromStageType: application.currentStage?.stageType ?? null,
          toStageType: target.stageType,
          status,
        }),
        role: "STUDENT",
        recipients: [{ userId: application.student.userId }],
        content: {
          title: `${application.drive.companyName} — ${target.name}`,
          message:
            status === "IN_PROGRESS"
              ? `Your application for ${roleName} has moved to the ${target.name} stage.${
                  promotion?.summary ? ` ${promotion.summary}` : ""
                }`
              : `Your application for ${roleName} is now marked ${STATUS_LABELS[status]}.${
                  status === "SELECTED" && promotion?.summary ? ` ${promotion.summary}` : ""
                }`,
          actionUrl: "/student-dashboard/applications",
        },
        dedupeKey: `stage-event:${stageEvent.id}`,
        resourceType: "Application",
        resourceId: applicationId,
      });
    }

      if (status === "SELECTED") {
        // The shared student lock (see features/student-bans/domain/locks.ts).
        const confirmed = await tx.packageConfirmation.findFirst({ where: { driveId: application.drive.id,
          sourceAmount: selectedDrive.packageOffered, sourceDisplay: selectedDrive.packageDisplay },
          orderBy: { sequence: 'desc' } });
        const placement = await tx.studentPlacement.create({
        data: {
          studentId: application.student.id,
          source: "APPLICATION",
          applicationId,
          driveId: application.drive.id,
          companyName: application.drive.companyName,
          roleName,
            packageOffered: confirmed?.amount ?? selectedDrive.packageOffered,
            packageDisplay: selectedDrive.packageDisplay,
          placedAt: now,
          recordedById: user.id,
        },
      });

      if (confirmed) await tx.packageConfirmation.create({ data: { placementId: placement.id,
        amount: confirmed.amount, sourceAmount: placement.packageOffered, sourceDisplay: placement.packageDisplay,
        basis: 'Selected offer: annual INR CTC inherited from confirmed drive ' + confirmed.id, confirmedById: user.id } });
      await tx.packageReconciliationJob.create({ data: { key: 'selection:' + placement.id } });
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.CREATE,
          entityType: AuditEntityType.STUDENT_PLACEMENT,
          entityId: placement.id,
          metadata: {
            source: "APPLICATION",
            studentId: application.student.id,
            applicationId,
            driveId: application.drive.id,
            companyName: application.drive.companyName,
            roleName,
          },
        },
        user.id
      );
    }
    return true;
  });
  if (!committed) return { success: false, error: "Application changed. Reload before updating." };

  await createAuditLog({
    action: AuditAction.TRANSITION,
    entityType: AuditEntityType.DRIVE_APPLICATION,
    entityId: applicationId,
    metadata: {
      driveId: application.drive.id,
      studentId: application.student.id,
      pipelineVersion: target.pipelineVersion.version,
      fromStageName: application.currentStage?.name ?? null,
      toStageName: target.name,
      fromStage: application.stage,
      toStage: stage,
      note: note || null,
      promotionId: promotion?.id ?? null,
      fromStatus: application.status,
      toStatus: status,
    },
  });

  if (options.revalidate !== false) {
    revalidateApplicationViews(application.drive.id);
  }

  return { success: true };
}

export function revalidateApplicationViews(driveId: string) {
  revalidatePath(`/admin-dashboard/drives/${driveId}`);
  revalidatePath(`/admin-dashboard/drives/${driveId}/applications`);
  revalidatePath("/admin-dashboard/students");
  revalidatePath("/admin-dashboard");
  revalidatePath("/student-dashboard");
}
