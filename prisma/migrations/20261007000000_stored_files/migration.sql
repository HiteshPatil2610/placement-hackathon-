-- Security SEC-003 / SEC-007: private files.
--
-- Student documents, profile photos, announcement attachments and roster
-- imports move from public Vercel Blob URLs to private blobs read only through
-- /api/files/<id>, which authorizes every request. This table is the record
-- of each file: a random object key (never derived from a student id), the
-- type detected from the bytes, size, hash, the uploader and the owning
-- student. Additive: a new enum and a new table; no existing row changes.
-- (Existing public URLs are moved by scripts/migrate-private-files.ts.)

-- CreateEnum
CREATE TYPE "StoredFileKind" AS ENUM ('PROFILE_PHOTO', 'TENTH_MARKSHEET', 'TWELFTH_MARKSHEET', 'DIPLOMA_MARKSHEET', 'GRADE_CARD', 'EXPERIENCE_CERTIFICATE', 'ANNOUNCEMENT_ATTACHMENT', 'ROSTER_IMPORT');

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL,
    "pathname" TEXT NOT NULL,
    "kind" "StoredFileKind" NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "originalName" TEXT,
    "sha256" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "studentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attachedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_pathname_key" ON "StoredFile"("pathname");

-- CreateIndex
CREATE INDEX "StoredFile_studentId_idx" ON "StoredFile"("studentId");

-- CreateIndex
CREATE INDEX "StoredFile_uploadedById_idx" ON "StoredFile"("uploadedById");

-- CreateIndex
CREATE INDEX "StoredFile_deletedAt_attachedAt_createdAt_idx" ON "StoredFile"("deletedAt", "attachedAt", "createdAt");

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Invariants the application relies on, enforced here as well.
-- Object keys live under private/ and are 32 random hex characters plus a
-- known extension — never a name, id or path segment someone chose.
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_pathname_random"
  CHECK ("pathname" ~ '^private/[0-9a-f]{32}\.(pdf|jpg|png|webp|xlsx|xls|csv)$');
-- Only the formats the upload rules allow.
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_contentType_allowed"
  CHECK ("contentType" IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel', 'text/csv'));
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_size_positive"
  CHECK ("size" > 0 AND "size" <= 5242880);
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_sha256_hex"
  CHECK ("sha256" ~ '^[0-9a-f]{64}$');
-- A profile file always names its student; announcement and import files never do.
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_student_owner"
  CHECK (("kind" IN ('ANNOUNCEMENT_ATTACHMENT', 'ROSTER_IMPORT')) = ("studentId" IS NULL));
