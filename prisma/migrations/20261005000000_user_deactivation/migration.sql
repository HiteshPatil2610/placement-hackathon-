-- Security Unit 02 — SEC-002 / SEC-010: accounts are deactivated, never
-- deleted, and a deleted User can no longer take a student's history with it.
--
-- 1. User.disabledAt / disabledReason / disabledById: an explicit,
--    application-level deactivated state. All nullable: every existing account
--    reads as active, exactly as before. No row is changed.
-- 2. Student.userId: ON DELETE CASCADE -> RESTRICT. Deleting a User used to
--    delete the student record and, through it, every application, snapshot,
--    stage event and placement. Now such a delete is refused. The column,
--    its values and every row are unchanged; only the rule on delete is.
--    Dropped and re-added in ONE statement so the table is never without its
--    foreign key.
--
-- Additive and non-destructive: no column, row or table is removed.

CREATE TYPE "UserDisabledReason" AS ENUM ('CLERK_ACCOUNT_DELETED', 'DISABLED_BY_SUPER_ADMIN');

ALTER TABLE "User" ADD COLUMN "disabledAt" TIMESTAMP(3),
ADD COLUMN "disabledById" TEXT,
ADD COLUMN "disabledReason" "UserDisabledReason";

CREATE INDEX "User_role_disabledAt_idx" ON "User"("role", "disabledAt");

ALTER TABLE "User" ADD CONSTRAINT "User_disabledById_fkey" FOREIGN KEY ("disabledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Student"
  DROP CONSTRAINT "Student_userId_fkey",
  ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
