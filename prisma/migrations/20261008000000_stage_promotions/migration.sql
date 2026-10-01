-- Stage promotions: the details an admin attaches when promoting applicants
-- to the next stage of a department drive (message, schedule, venue, meeting
-- link, private attachment). Additive only: one new table, one nullable
-- column on ApplicationStageEvent, one new StoredFileKind value. No row is
-- changed.

-- AlterEnum
ALTER TYPE "StoredFileKind" ADD VALUE 'STAGE_ATTACHMENT';

-- AlterTable
ALTER TABLE "ApplicationStageEvent" ADD COLUMN     "promotionId" TEXT;

-- CreateTable
CREATE TABLE "StagePromotion" (
    "id" TEXT NOT NULL,
    "driveDepartmentConfigId" TEXT NOT NULL,
    "toStageId" TEXT NOT NULL,
    "createdById" TEXT,
    "message" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "venue" TEXT,
    "meetingLink" TEXT,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StagePromotion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StagePromotion_driveDepartmentConfigId_idx" ON "StagePromotion"("driveDepartmentConfigId");

-- CreateIndex
CREATE INDEX "StagePromotion_attachmentUrl_idx" ON "StagePromotion"("attachmentUrl");

-- CreateIndex
CREATE INDEX "ApplicationStageEvent_promotionId_idx" ON "ApplicationStageEvent"("promotionId");

-- AddForeignKey
ALTER TABLE "ApplicationStageEvent" ADD CONSTRAINT "ApplicationStageEvent_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "StagePromotion"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_driveDepartmentConfigId_fkey" FOREIGN KEY ("driveDepartmentConfigId") REFERENCES "DriveDepartmentConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "RecruitmentStage"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE NO ACTION ON UPDATE CASCADE;


-- Hand-written: a promotion is history, like the stage events it belongs to.
CREATE TRIGGER "StagePromotion_no_update"
  BEFORE UPDATE ON "StagePromotion"
  FOR EACH ROW EXECUTE FUNCTION "recruitment_history_immutable"();

-- A promotion carries at least one detail, within sensible lengths.
ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_has_detail"
  CHECK (
    "message" IS NOT NULL OR "scheduledAt" IS NOT NULL OR "venue" IS NOT NULL
    OR "meetingLink" IS NOT NULL OR "attachmentUrl" IS NOT NULL
  );

ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_lengths"
  CHECK (
    ("message" IS NULL OR length("message") <= 2000)
    AND ("venue" IS NULL OR length("venue") <= 200)
    AND ("meetingLink" IS NULL OR length("meetingLink") <= 500)
    AND ("attachmentName" IS NULL OR length("attachmentName") <= 120)
  );

-- A meeting link is http(s) only; an attachment is a private file reference
-- and always has its display name.
ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_meeting_link_http"
  CHECK ("meetingLink" IS NULL OR "meetingLink" ~* '^https?://');

ALTER TABLE "StagePromotion" ADD CONSTRAINT "StagePromotion_attachment_ref"
  CHECK (
    ("attachmentUrl" IS NULL AND "attachmentName" IS NULL)
    OR ("attachmentUrl" ~ '^/api/files/[a-z0-9]{20,40}$' AND "attachmentName" IS NOT NULL)
  );
