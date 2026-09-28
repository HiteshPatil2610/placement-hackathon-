-- Security SEC-002 / SEC-010 (continued): identity invariants in the database,
-- and no business history deleted through a student or an account.
--
-- 1. "User_email_lower_key": a UNIQUE index on LOWER(email). "User_email_key"
--    already made the exact string unique, but "Admin@College.edu" and
--    "admin@college.edu" were two different values to it. lib/auth.ts already
--    refuses a case-variant of an existing address; this makes it impossible
--    at the database too, whatever writes the row. Pre-checked on the target:
--    no two existing emails differ only in case (the index creation fails, and
--    the migration with it, if any do — nothing is rewritten).
-- 2. "User_clerkId_not_blank": a Clerk identity id is never empty. "clerkId"
--    is already NOT NULL and UNIQUE (one identity <-> one account); an empty
--    string would be a second "no identity" value that could be bound to.
-- 3. ON DELETE CASCADE -> RESTRICT on the three relations that could still
--    delete business history:
--      DriveApplication.studentId  (the application, and through it its
--                                   snapshot and stage events)
--      StudentPlacement.studentId  (placement history)
--      DepartmentAdmin.userId      (which department an admin ran; whether
--                                   their access was revoked)
--    Each FK is dropped and re-added in ONE statement, so the table is never
--    without it. Columns, values and rows are unchanged; only the rule on
--    delete is. The app never deletes a User (accounts are deactivated) and
--    retires a student record only when it has no applications, placements or
--    drops, so no app path is affected — a delete that would destroy history
--    is now refused by the database instead of relying on that code.
--
-- Additive and non-destructive: no column, row or table is removed.

CREATE UNIQUE INDEX "User_email_lower_key" ON "User" (LOWER("email"));

ALTER TABLE "User"
  ADD CONSTRAINT "User_clerkId_not_blank" CHECK (length(btrim("clerkId")) > 0);

ALTER TABLE "DriveApplication"
  DROP CONSTRAINT "DriveApplication_studentId_fkey",
  ADD CONSTRAINT "DriveApplication_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StudentPlacement"
  DROP CONSTRAINT "StudentPlacement_studentId_fkey",
  ADD CONSTRAINT "StudentPlacement_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DepartmentAdmin"
  DROP CONSTRAINT "DepartmentAdmin_userId_fkey",
  ADD CONSTRAINT "DepartmentAdmin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
