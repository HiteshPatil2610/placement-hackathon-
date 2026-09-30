-- Run as the role that owns CampusHire's public-schema tables, after creating
-- campushire_runtime with LOGIN, a unique password and no privileged membership.
-- This grants only the DML the app needs; no CREATE, TRUNCATE, REFERENCES or
-- TRIGGER privileges. Re-run after migrations to audit newly added tables.

-- PostgreSQL versions and upgraded databases differ in whether PUBLIC can
-- create objects in the public schema. The owner retains CREATE implicitly.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO campushire_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  TO campushire_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
  TO campushire_runtime;
-- PostgreSQL has no GRANT ... ON ALL TYPES IN SCHEMA syntax. Existing enum
-- types normally grant USAGE to PUBLIC by default; check any custom revokes
-- and grant individual types if the runtime cannot use one.

-- Migration history and immutable records are narrower than general DML.
REVOKE ALL ON TABLE public."_prisma_migrations" FROM campushire_runtime;
REVOKE UPDATE, DELETE ON TABLE public."AuditLog" FROM campushire_runtime;
REVOKE UPDATE, DELETE ON TABLE public."DriveApplicationSnapshot" FROM campushire_runtime;
REVOKE UPDATE, DELETE ON TABLE public."ApplicationStageEvent" FROM campushire_runtime;

-- These defaults apply only to objects created by the role executing this
-- script. Run as the actual migration owner (not merely a member of it).
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO campushire_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO campushire_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON TYPES TO campushire_runtime;
