-- AlterTable
ALTER TYPE "NotificationEvent" ADD VALUE 'PACKAGE_POLICY_CHANGED';

ALTER TABLE "InstitutionSettings" ADD COLUMN     "packagePolicyUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "packagePolicyUpdatedById" TEXT,
ADD COLUMN     "packagePolicyVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "placedStudentPackageMultiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.50,
ADD COLUMN     "placedStudentUpgradeEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PackageConfirmation" (
    "sequence" BIGSERIAL NOT NULL,
    "id" TEXT NOT NULL,
    "driveId" TEXT,
    "placementId" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "sourceAmount" DECIMAL(10,2),
    "sourceDisplay" TEXT,
    "basis" TEXT NOT NULL,
    "confirmedById" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackageConfirmation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackageReconciliationJob" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "cursor" TEXT,
    "completedAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackageReconciliationJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PackageConfirmation_driveId_confirmedAt_idx" ON "PackageConfirmation"("driveId", "confirmedAt");
CREATE UNIQUE INDEX "PackageConfirmation_sequence_key" ON "PackageConfirmation"("sequence");

-- CreateIndex
CREATE INDEX "PackageConfirmation_placementId_confirmedAt_idx" ON "PackageConfirmation"("placementId", "confirmedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PackageReconciliationJob_key_key" ON "PackageReconciliationJob"("key");

-- CreateIndex
CREATE INDEX "PackageReconciliationJob_completedAt_createdAt_idx" ON "PackageReconciliationJob"("completedAt", "createdAt");

-- AddForeignKey
ALTER TABLE "InstitutionSettings" ADD CONSTRAINT "InstitutionSettings_packagePolicyUpdatedById_fkey" FOREIGN KEY ("packagePolicyUpdatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageConfirmation" ADD CONSTRAINT "PackageConfirmation_driveId_fkey" FOREIGN KEY ("driveId") REFERENCES "Drive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageConfirmation" ADD CONSTRAINT "PackageConfirmation_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "StudentPlacement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageConfirmation" ADD CONSTRAINT "PackageConfirmation_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InstitutionSettings" ADD CONSTRAINT "package_multiplier_bounds"
  CHECK ("placedStudentPackageMultiplier" BETWEEN 1 AND 10 AND "packagePolicyVersion" > 0);
ALTER TABLE "PackageConfirmation" ADD CONSTRAINT "package_confirmation_subject"
  CHECK (("driveId" IS NULL) <> ("placementId" IS NULL));
ALTER TABLE "PackageConfirmation" ADD CONSTRAINT "package_confirmation_positive"
  CHECK ("amount" > 0 AND length(trim("basis")) > 0);
CREATE FUNCTION package_confirmation_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Package confirmation history is immutable'; END $$;
CREATE TRIGGER "PackageConfirmation_immutable" BEFORE UPDATE OR DELETE ON "PackageConfirmation"
FOR EACH ROW EXECUTE FUNCTION package_confirmation_immutable();

-- All comparison arithmetic stays NUMERIC; no threshold rounding. No legacy
-- parsed amount is attested by this migration. A changed drive invalidates
-- its old confirmation until the current amount/display are confirmed again.
CREATE FUNCTION package_upgrade_decisions(student_ids text[], drive_ids text[])
RETURNS TABLE (
  "studentId" text, "driveId" text, "placed" boolean, "enabled" boolean,
  "version" integer, "multiplier" text, "baseline" text, "threshold" text,
  "candidate" text, "placementIds" text[], "code" text
) LANGUAGE sql STABLE AS $$
WITH policy AS (
  SELECT COALESCE(i."placedStudentUpgradeEnabled", false) enabled,
         COALESCE(i."placedStudentPackageMultiplier", 1.50) multiplier,
         COALESCE(i."packagePolicyVersion", 1) version
  FROM (SELECT 1) singleton LEFT JOIN "InstitutionSettings" i ON i.id = 'institution'
), baseline AS (
  SELECT s.id, count(p.id) > 0 placed,
         count(p.id) = count(v.amount) confirmed,
         max(v.amount) amount,
         COALESCE(array_agg(p.id ORDER BY p.id) FILTER (WHERE p.id IS NOT NULL), ARRAY[]::text[]) ids
  FROM "Student" s LEFT JOIN "StudentPlacement" p ON p."studentId" = s.id AND p."revokedAt" IS NULL
  LEFT JOIN LATERAL (
    SELECT c.amount FROM "PackageConfirmation" c
    WHERE c."placementId" = p.id
      AND c."sourceAmount" IS NOT DISTINCT FROM p."packageOffered"
      AND c."sourceDisplay" IS NOT DISTINCT FROM p."packageDisplay"
    ORDER BY c."sequence" DESC LIMIT 1
  ) v ON true
  WHERE s.id = ANY(student_ids) GROUP BY s.id
), candidate AS (
  SELECT d.id, v.amount FROM "Drive" d
  LEFT JOIN LATERAL (
    SELECT c.amount FROM "PackageConfirmation" c WHERE c."driveId" = d.id
      AND c."sourceAmount" IS NOT DISTINCT FROM d."packageOffered"
      AND c."sourceDisplay" IS NOT DISTINCT FROM d."packageDisplay"
    ORDER BY c."sequence" DESC LIMIT 1
  ) v ON true WHERE d.id = ANY(drive_ids)
  UNION ALL SELECT ''::text, NULL::numeric WHERE cardinality(drive_ids) = 0
)
SELECT b.id, d.id, b.placed, p.enabled, p.version, p.multiplier::text,
  CASE WHEN b.confirmed THEN b.amount::text END,
  CASE WHEN b.confirmed THEN (b.amount * p.multiplier)::text END,
  d.amount::text, b.ids,
  CASE WHEN NOT b.placed THEN 'UNPLACED'
       WHEN NOT p.enabled THEN 'PLACED_UPGRADE_DISABLED'
       WHEN NOT b.confirmed OR b.amount IS NULL THEN 'CURRENT_PACKAGE_UNCONFIRMED'
       WHEN d.amount IS NULL THEN 'DRIVE_PACKAGE_UNCONFIRMED'
       WHEN d.amount > b.amount * p.multiplier THEN 'PACKAGE_UPGRADE_ALLOWED'
       ELSE 'PACKAGE_NOT_ABOVE_THRESHOLD' END
FROM baseline b CROSS JOIN candidate d CROSS JOIN policy p
ORDER BY array_position(student_ids, b.id), array_position(drive_ids, d.id);
$$;
