-- Generated with prisma migrate diff (schema to schema, no live database).
ALTER TABLE "StoredFile" ADD COLUMN "blobDeletedAt" TIMESTAMP(3),
ADD COLUMN "departmentId" TEXT;

-- Existing student files and announcements get their current department as
-- metadata. An old roster's upload-time department cannot be reconstructed
-- safely if its admin moved; leave it NULL so it must be uploaded again.
UPDATE "StoredFile" f SET "departmentId" = s."departmentId"
FROM "Student" s WHERE f."studentId" = s.id;
UPDATE "StoredFile" f SET "departmentId" = a."departmentId"
FROM "DepartmentAdmin" a WHERE f."uploadedById" = a."userId" AND f."kind" = 'ANNOUNCEMENT_ATTACHMENT';

ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_deleted_before_purged"
CHECK ("blobDeletedAt" IS NULL OR "deletedAt" IS NOT NULL);
