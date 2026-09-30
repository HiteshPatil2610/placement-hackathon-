import { PrismaClient } from "@prisma/client";

const role = process.env.RUNTIME_ROLE ?? "campushire_runtime";
const prisma = new PrismaClient();

try {
  const rows = await prisma.$queryRaw`
    SELECT r.rolname AS role,
           r.rolcanlogin AS can_login,
           r.rolsuper AS superuser,
           r.rolcreatedb AS create_database,
           r.rolcreaterole AS create_role,
           r.rolreplication AS replication,
           has_schema_privilege(r.oid, 'public', 'CREATE') AS create_in_public,
           has_database_privilege(r.oid, current_database(), 'CREATE') AS create_schema,
           has_table_privilege(r.oid, 'public."AuditLog"', 'INSERT') AS audit_insert,
           has_table_privilege(r.oid, 'public."AuditLog"', 'UPDATE') AS audit_update,
           has_table_privilege(r.oid, 'public."AuditLog"', 'DELETE') AS audit_delete,
           has_table_privilege(r.oid, 'public."AuditLog"', 'TRUNCATE') AS audit_truncate,
           has_table_privilege(r.oid, 'public."_prisma_migrations"', 'INSERT') AS migration_insert,
           pg_has_role(r.oid, 'neon_superuser', 'MEMBER') AS neon_superuser_member,
           (SELECT pg_get_userbyid(c.relowner) FROM pg_class c
            WHERE c.oid = 'public."AuditLog"'::regclass) AS audit_owner
      FROM pg_roles r WHERE r.rolname = ${role}
  `;

  if (rows.length !== 1) throw new Error(`Role ${role} was not found`);
  const result = rows[0];
  console.log(JSON.stringify(result, null, 2));
  const forbidden = [
    "superuser", "create_database", "create_role", "replication",
    "create_in_public", "create_schema", "audit_update", "audit_delete",
    "audit_truncate", "migration_insert", "neon_superuser_member",
  ];
  if (!result.audit_insert || result.audit_owner === role || forbidden.some((key) => result[key])) {
    process.exitCode = 1;
    console.error("Runtime role privilege check failed");
  }
} finally {
  await prisma.$disconnect();
}
