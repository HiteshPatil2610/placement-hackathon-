-- Application audit history is append-only, including for the application
-- database role executing raw SQL. The deployment owner must retain control
-- of DDL privileges; a table owner/superuser can always disable triggers.
ALTER TABLE "AuditLog" ADD COLUMN "result" TEXT NOT NULL DEFAULT 'SUCCESS';
UPDATE "AuditLog" SET "result" = 'DENIED' WHERE "action" = 'FILE_ACCESS_DENIED';
UPDATE "AuditLog" SET "result" = 'FAILED' WHERE "action" = 'NOTIFY_FAILED';
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_result_allowed"
  CHECK ("result" IN ('SUCCESS', 'FAILED', 'DENIED'));

CREATE FUNCTION "audit_log_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only'
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE TRIGGER "AuditLog_no_update_or_delete"
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION "audit_log_append_only"();

CREATE TRIGGER "AuditLog_no_truncate"
  BEFORE TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION "audit_log_append_only"();
