-- Offer-rejection application restrictions ("bans").
--
-- Additive only. No ban is created for any existing revoked placement, and
-- existing revocations keep a NULL classification ("unknown"): they are not
-- assumed to be offer rejections. Default policy: 4 opportunities.
--
-- The two new NotificationEvent values are not used in this migration
-- (a new enum value cannot be used in the transaction that adds it).
-- Rehearse on a Neon branch first (context/code-standards.md).

-- CreateEnum
CREATE TYPE "PlacementRevocationKind" AS ENUM ('RECORD_CORRECTION', 'STUDENT_OFFER_REJECTION');

-- CreateEnum
CREATE TYPE "BanAdjustmentAction" AS ENUM ('ADJUST', 'WAIVE');

-- AlterEnum


ALTER TYPE "NotificationEvent" ADD VALUE 'APPLICATION_RESTRICTION';
ALTER TYPE "NotificationEvent" ADD VALUE 'OFFER_REJECTION_BAN_ISSUED';

-- AlterTable
ALTER TABLE "StudentPlacement" ADD COLUMN     "revocationKind" "PlacementRevocationKind";

-- AlterTable
ALTER TABLE "InstitutionSettings" ADD COLUMN     "banPolicyUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "banPolicyUpdatedById" TEXT,
ADD COLUMN     "banPolicyVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "defaultOfferRejectionBanCount" INTEGER NOT NULL DEFAULT 4;

-- CreateTable
CREATE TABLE "StudentDriveBan" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "sourcePlacementId" TEXT NOT NULL,
    "issuedDepartmentId" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL,
    "originalTargetCount" INTEGER NOT NULL,
    "policyVersionAtIssue" INTEGER NOT NULL,
    "policyUpdatedAtAtIssue" TIMESTAMP(3),
    "effectiveTargetCount" INTEGER NOT NULL,
    "nextSequence" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "allocationCompletedAt" TIMESTAMP(3),
    "waivedAt" TIMESTAMP(3),
    "waivedById" TEXT,
    "waiverReason" TEXT,
    "operationKey" TEXT,

    CONSTRAINT "StudentDriveBan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentDriveBanOpportunity" (
    "id" TEXT NOT NULL,
    "banId" TEXT NOT NULL,
    "masterDriveId" TEXT NOT NULL,
    "departmentDriveConfigId" TEXT,
    "sequence" INTEGER NOT NULL,
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eligibilityEvidence" JSONB NOT NULL,

    CONSTRAINT "StudentDriveBanOpportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentDriveBanAdjustment" (
    "id" TEXT NOT NULL,
    "banId" TEXT NOT NULL,
    "action" "BanAdjustmentAction" NOT NULL,
    "previousTarget" INTEGER NOT NULL,
    "newTarget" INTEGER NOT NULL,
    "actorId" TEXT,
    "reason" TEXT NOT NULL,
    "priorVersion" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentDriveBanAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentDriveBan_sourcePlacementId_key" ON "StudentDriveBan"("sourcePlacementId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentDriveBan_operationKey_key" ON "StudentDriveBan"("operationKey");

-- CreateIndex
CREATE INDEX "StudentDriveBan_studentId_waivedAt_idx" ON "StudentDriveBan"("studentId", "waivedAt");

-- CreateIndex
CREATE INDEX "StudentDriveBan_issuedDepartmentId_idx" ON "StudentDriveBan"("issuedDepartmentId");

-- CreateIndex
CREATE INDEX "StudentDriveBanOpportunity_masterDriveId_idx" ON "StudentDriveBanOpportunity"("masterDriveId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentDriveBanOpportunity_banId_masterDriveId_key" ON "StudentDriveBanOpportunity"("banId", "masterDriveId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentDriveBanOpportunity_banId_sequence_key" ON "StudentDriveBanOpportunity"("banId", "sequence");

-- CreateIndex
CREATE INDEX "StudentDriveBanAdjustment_banId_createdAt_idx" ON "StudentDriveBanAdjustment"("banId", "createdAt");

-- AddForeignKey
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_sourcePlacementId_fkey" FOREIGN KEY ("sourcePlacementId") REFERENCES "StudentPlacement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_issuedDepartmentId_fkey" FOREIGN KEY ("issuedDepartmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_waivedById_fkey" FOREIGN KEY ("waivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBanOpportunity" ADD CONSTRAINT "StudentDriveBanOpportunity_banId_fkey" FOREIGN KEY ("banId") REFERENCES "StudentDriveBan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBanOpportunity" ADD CONSTRAINT "StudentDriveBanOpportunity_masterDriveId_fkey" FOREIGN KEY ("masterDriveId") REFERENCES "Drive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBanOpportunity" ADD CONSTRAINT "StudentDriveBanOpportunity_departmentDriveConfigId_fkey" FOREIGN KEY ("departmentDriveConfigId") REFERENCES "DriveDepartmentConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBanAdjustment" ADD CONSTRAINT "StudentDriveBanAdjustment_banId_fkey" FOREIGN KEY ("banId") REFERENCES "StudentDriveBan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDriveBanAdjustment" ADD CONSTRAINT "StudentDriveBanAdjustment_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstitutionSettings" ADD CONSTRAINT "InstitutionSettings_banPolicyUpdatedById_fkey" FOREIGN KEY ("banPolicyUpdatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Checks
-- ---------------------------------------------------------------------------

-- Policy: a whole number of opportunities, bounded so a typo cannot impose an
-- effectively permanent ban. The same bound is validated in the app.
ALTER TABLE "InstitutionSettings" ADD CONSTRAINT "InstitutionSettings_ban_count_range"
  CHECK ("defaultOfferRejectionBanCount" BETWEEN 0 AND 100);
ALTER TABLE "InstitutionSettings" ADD CONSTRAINT "InstitutionSettings_ban_policy_version_positive"
  CHECK ("banPolicyVersion" >= 1);

-- A classification only ever accompanies a revocation.
ALTER TABLE "StudentPlacement" ADD CONSTRAINT "StudentPlacement_revocation_kind_needs_revocation"
  CHECK ("revocationKind" IS NULL OR "revokedAt" IS NOT NULL);

ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_targets_range"
  CHECK ("originalTargetCount" BETWEEN 0 AND 100 AND "effectiveTargetCount" BETWEEN 0 AND 100);
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_counters_positive"
  CHECK ("nextSequence" >= 1 AND "version" >= 1 AND "policyVersionAtIssue" >= 1);
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_reason_present"
  CHECK (length(btrim("reason")) >= 5);
-- A waiver is complete or absent (the actor may be nulled later by SET NULL).
ALTER TABLE "StudentDriveBan" ADD CONSTRAINT "StudentDriveBan_waiver_complete"
  CHECK (
    ("waivedAt" IS NULL AND "waivedById" IS NULL AND "waiverReason" IS NULL)
    OR ("waivedAt" IS NOT NULL AND "waiverReason" IS NOT NULL AND length(btrim("waiverReason")) >= 5)
  );

-- At most one ban per student still allocating opportunities. A completed or
-- waived ban no longer allocates; completed ones still restrict their drives.
CREATE UNIQUE INDEX "StudentDriveBan_one_allocating_per_student"
  ON "StudentDriveBan"("studentId")
  WHERE "waivedAt" IS NULL AND "allocationCompletedAt" IS NULL;

ALTER TABLE "StudentDriveBanOpportunity" ADD CONSTRAINT "StudentDriveBanOpportunity_sequence_positive"
  CHECK ("sequence" >= 1);

ALTER TABLE "StudentDriveBanAdjustment" ADD CONSTRAINT "StudentDriveBanAdjustment_valid"
  CHECK (
    "previousTarget" BETWEEN 0 AND 100
    AND "newTarget" BETWEEN 0 AND 100
    AND "priorVersion" >= 1
    AND length(btrim("reason")) >= 5
  );

-- ---------------------------------------------------------------------------
-- History protection
-- ---------------------------------------------------------------------------

-- Placement history: the one-time revocation may now also set the
-- classification; once revoked, the classification is fixed like the rest.
-- Everything else is unchanged from 20260923000000_student_placement.
CREATE OR REPLACE FUNCTION "student_placement_history"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."studentId"      IS DISTINCT FROM OLD."studentId"
  OR NEW."source"         IS DISTINCT FROM OLD."source"
  OR NEW."applicationId"  IS DISTINCT FROM OLD."applicationId"
  OR NEW."driveId"        IS DISTINCT FROM OLD."driveId"
  OR NEW."companyName"    IS DISTINCT FROM OLD."companyName"
  OR NEW."roleName"       IS DISTINCT FROM OLD."roleName"
  OR NEW."packageOffered" IS DISTINCT FROM OLD."packageOffered"
  OR NEW."packageDisplay" IS DISTINCT FROM OLD."packageDisplay"
  OR NEW."placedAt"       IS DISTINCT FROM OLD."placedAt"
  OR NEW."createdAt"      IS DISTINCT FROM OLD."createdAt"
  OR (OLD."recordedById" IS NOT NULL AND NEW."recordedById" IS NOT NULL
      AND NEW."recordedById" <> OLD."recordedById")
  OR (OLD."recordedById" IS NULL AND NEW."recordedById" IS NOT NULL)
  THEN
    RAISE EXCEPTION 'A placement record cannot be edited (placement %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF OLD."revokedAt" IS NOT NULL AND (
       NEW."revokedAt" IS DISTINCT FROM OLD."revokedAt"
    OR NEW."revokeReason" IS DISTINCT FROM OLD."revokeReason"
    OR NEW."revocationKind" IS DISTINCT FROM OLD."revocationKind"
    OR (NEW."revokedById" IS NOT NULL AND NEW."revokedById" IS DISTINCT FROM OLD."revokedById")
  ) THEN
    RAISE EXCEPTION 'A revoked placement cannot be changed (placement %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- A ban's issuance is permanent. Only these move afterwards: the effective
-- target, the allocation cursor and completion, the version, the waiver
-- (once), and actor ids being nulled by SET NULL when a user is deleted.
-- A ban is never deleted.
CREATE FUNCTION "student_drive_ban_history"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'A drive ban cannot be deleted (ban %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW."studentId"              IS DISTINCT FROM OLD."studentId"
  OR NEW."sourcePlacementId"      IS DISTINCT FROM OLD."sourcePlacementId"
  OR NEW."issuedDepartmentId"     IS DISTINCT FROM OLD."issuedDepartmentId"
  OR NEW."createdAt"              IS DISTINCT FROM OLD."createdAt"
  OR NEW."reason"                 IS DISTINCT FROM OLD."reason"
  OR NEW."originalTargetCount"    IS DISTINCT FROM OLD."originalTargetCount"
  OR NEW."policyVersionAtIssue"   IS DISTINCT FROM OLD."policyVersionAtIssue"
  OR NEW."policyUpdatedAtAtIssue" IS DISTINCT FROM OLD."policyUpdatedAtAtIssue"
  OR NEW."operationKey"           IS DISTINCT FROM OLD."operationKey"
  OR (NEW."createdById" IS NOT NULL AND NEW."createdById" IS DISTINCT FROM OLD."createdById")
  OR NEW."nextSequence" < OLD."nextSequence"
  OR NEW."version" < OLD."version"
  THEN
    RAISE EXCEPTION 'The issuance of a drive ban cannot be edited (ban %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF OLD."waivedAt" IS NOT NULL AND (
       NEW."waivedAt" IS DISTINCT FROM OLD."waivedAt"
    OR NEW."waiverReason" IS DISTINCT FROM OLD."waiverReason"
    OR NEW."effectiveTargetCount" IS DISTINCT FROM OLD."effectiveTargetCount"
    OR (NEW."waivedById" IS NOT NULL AND NEW."waivedById" IS DISTINCT FROM OLD."waivedById")
  ) THEN
    RAISE EXCEPTION 'A waived drive ban cannot be changed (ban %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "StudentDriveBan_history"
  BEFORE UPDATE OR DELETE ON "StudentDriveBan"
  FOR EACH ROW EXECUTE FUNCTION "student_drive_ban_history"();

-- The opportunity ledger is append-only. The single permitted change is the
-- department-instance reference being nulled by its SET NULL foreign key.
CREATE FUNCTION "student_drive_ban_opportunity_history"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'A counted opportunity cannot be deleted (row %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW."banId"               IS DISTINCT FROM OLD."banId"
  OR NEW."masterDriveId"       IS DISTINCT FROM OLD."masterDriveId"
  OR NEW."sequence"            IS DISTINCT FROM OLD."sequence"
  OR NEW."discoveredAt"        IS DISTINCT FROM OLD."discoveredAt"
  OR NEW."eligibilityEvidence" IS DISTINCT FROM OLD."eligibilityEvidence"
  OR (NEW."departmentDriveConfigId" IS NOT NULL
      AND NEW."departmentDriveConfigId" IS DISTINCT FROM OLD."departmentDriveConfigId")
  THEN
    RAISE EXCEPTION 'A counted opportunity cannot be changed (row %)', OLD."id"
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "StudentDriveBanOpportunity_history"
  BEFORE UPDATE OR DELETE ON "StudentDriveBanOpportunity"
  FOR EACH ROW EXECUTE FUNCTION "student_drive_ban_opportunity_history"();

-- Adjustment history is append-only (the actor may be nulled by SET NULL).
CREATE FUNCTION "student_drive_ban_adjustment_history"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'A ban adjustment cannot be deleted'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW."banId"          IS DISTINCT FROM OLD."banId"
  OR NEW."action"         IS DISTINCT FROM OLD."action"
  OR NEW."previousTarget" IS DISTINCT FROM OLD."previousTarget"
  OR NEW."newTarget"      IS DISTINCT FROM OLD."newTarget"
  OR NEW."reason"         IS DISTINCT FROM OLD."reason"
  OR NEW."priorVersion"   IS DISTINCT FROM OLD."priorVersion"
  OR NEW."createdAt"      IS DISTINCT FROM OLD."createdAt"
  OR (NEW."actorId" IS NOT NULL AND NEW."actorId" IS DISTINCT FROM OLD."actorId")
  THEN
    RAISE EXCEPTION 'A ban adjustment is history and cannot be changed'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "StudentDriveBanAdjustment_history"
  BEFORE UPDATE OR DELETE ON "StudentDriveBanAdjustment"
  FOR EACH ROW EXECUTE FUNCTION "student_drive_ban_adjustment_history"();
