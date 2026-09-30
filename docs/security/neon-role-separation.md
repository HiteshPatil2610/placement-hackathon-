# Neon owner and runtime role separation

Use a separate role for the deployed app. The owner continues to run Prisma
migrations and backfills. Do this on an isolated Neon branch first; the app must
stay on its current connection until the probe passes. Role creation and grants
change database access, so take a backup branch and review the current grants
before applying them to the shared branch.

1. Identify the database, current migration owner, and public-schema table
   owners with read-only queries:

   ```sql
   SELECT current_database(), current_user;
   SELECT n.nspname, c.relname, pg_get_userbyid(c.relowner) AS owner
   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
   ORDER BY c.relname;
   SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolreplication
   FROM pg_roles WHERE rolname IN (current_user, 'campushire_runtime');
   ```

2. In Neon's **production branch** Roles page, create `campushire_runtime`
   with login credentials. Keep the generated password in the deployment
   secret manager; never put it in a SQL file, Git, or chat. Confirm its SQL
   attributes are `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION
   NOINHERIT`, and that it has no membership in the owner role. The isolated
   integration branch currently has a **NOLOGIN** role of this name for grant
   rehearsal only; it cannot serve app traffic.
3. Connect as the **actual table owner** and execute
   [neon-runtime-grants.sql](neon-runtime-grants.sql). If table ownership is
   split, each owner must grant privileges on its objects. Do not make the
   runtime role a member of the owner role or `neon_superuser`.
4. Obtain a pooled connection string for `campushire_runtime` as
   `DATABASE_URL`; use a direct connection for the **same runtime role** as
   `DATABASE_URL_UNPOOLED` wherever the app build requires it. Keep both owner
   connection strings outside the Vercel runtime environment. For migration
   jobs only, set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the owner
   connections for that process, then run `npx prisma migrate deploy`. Never
   run migration commands with the runtime role.
5. On the isolated branch, connect as `campushire_runtime` and verify:

   ```sql
   SELECT current_user, pg_has_role(current_user, 'neon_superuser', 'member')
     AS neon_superuser_member,
     has_schema_privilege(current_user, 'public', 'CREATE') AS can_create,
     has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_schema,
     has_table_privilege(current_user, 'public."AuditLog"', 'INSERT') AS can_audit_insert,
     has_table_privilege(current_user, 'public."AuditLog"', 'UPDATE') AS can_audit_update,
     has_table_privilege(current_user, 'public."AuditLog"', 'TRUNCATE') AS can_audit_truncate,
     has_table_privilege(current_user, 'public."_prisma_migrations"', 'INSERT') AS can_write_migrations;
   ```

   Expected: only `can_audit_insert` is true. If `can_create_schema` is true,
   inspect database grants and revoke `CREATE` from `PUBLIC` or the runtime
   role before switching traffic. Also try a transaction that
   inserts a disposable audit row and rolls back; verify `ALTER TABLE
   public."AuditLog" DISABLE TRIGGER "AuditLog_no_update_or_delete"` is denied.
   Run the app's 55 database integration tests against this isolated branch,
   then smoke-test Student/Admin/Super Admin flows with the runtime URL. The
   integration fixture cleanup needs to be checked for operations outside
   runtime DML, so a separate owner-run fixture setup may be necessary.
6. Rotate the deployed database URLs to the runtime role in staging, verify
   the same probes and app flows, then repeat on production after a backup and
   a staged rollout. Reapply grants after migrations that add tables and
   explicitly narrow any new immutable table. Confirm all public-schema
   objects remain owned by the migration role.

PostgreSQL ownership is the key boundary: a table owner can alter a table and
disable its triggers even when ordinary DML privileges are revoked. The
runtime role must not own the tables or inherit an owner role.

On 2026-09-30 the grant script was executed on the isolated
`integration-tests` branch. `node scripts/verify-runtime-grants.mjs` reported
AuditLog INSERT allowed, AuditLog UPDATE/DELETE/TRUNCATE denied, migration
INSERT denied, schema/database CREATE denied, no `neon_superuser` membership,
and AuditLog owned by `CampuHire_owner`. The 55 integration tests passed using
the owner connection. A login-role app smoke test and the production switch
remain outstanding.
