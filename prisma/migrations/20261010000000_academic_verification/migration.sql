-- Existing academic rows were entered by students or imported before source
-- attestation existed. Treat all of them as unverified until an admin reviews.
CREATE TYPE "AcademicVerificationStatus" AS ENUM ('SELF_REPORTED', 'VERIFIED', 'REJECTED');
CREATE TYPE "AcademicDataSource" AS ENUM ('STUDENT_SELF_REPORT', 'ADMIN_ATTESTATION');

ALTER TABLE "StudentAcademic"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "verificationStatus" "AcademicVerificationStatus" NOT NULL DEFAULT 'SELF_REPORTED',
  ADD COLUMN "dataSource" "AcademicDataSource" NOT NULL DEFAULT 'STUDENT_SELF_REPORT',
  ADD COLUMN "verifiedVersion" INTEGER,
  ADD COLUMN "verifiedAcademicValues" JSONB,
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ADD COLUMN "verifiedById" TEXT;

CREATE INDEX "StudentAcademic_verificationStatus_idx" ON "StudentAcademic"("verificationStatus");
ALTER TABLE "StudentAcademic" ADD CONSTRAINT "StudentAcademic_verifiedById_fkey"
  FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
