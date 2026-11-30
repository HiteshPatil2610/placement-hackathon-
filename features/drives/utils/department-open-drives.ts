import { Prisma } from "@prisma/client";

/**
 * How many drives one department's students can apply to right now, as a SQL
 * sub-select for the dashboards that aggregate in Postgres.
 *
 * "Open for a department" is exactly what that department's students see as
 * open (`studentDriveCandidateWhere` plus the application window):
 *  - the department is linked to the drive (DriveEligibleDepartment),
 *  - the department has PUBLISHED its instance of the drive,
 *  - the master is not archived or cancelled,
 *  - applications have started, and the department's deadline — its own
 *    override when it set one, else the master's — has not passed.
 *
 * So a campus drive the Super Admin assigned and the department published
 * counts, and a department's own unpublished draft does not. The previous
 * count (`Drive.departmentId = dept`) had both of those the wrong way round.
 *
 * `department` is either a department id (bound as a parameter, never
 * interpolated) or a SQL reference to the outer query's department id column
 * (e.g. `Prisma.raw('d."id"')`) for a per-row count. The aliases inside
 * (`odr`, `odc`, `ode`) are chosen not to collide with an outer query's.
 */
export function departmentOpenDriveCountSql(department: string | Prisma.Sql): Prisma.Sql {
  return Prisma.sql`(
    SELECT COUNT(*)
    FROM "Drive" odr
    JOIN "DriveDepartmentConfig" odc
      ON odc."driveId" = odr.id
     AND odc."departmentId" = ${department}
     AND odc."status" = 'PUBLISHED'
    WHERE odr."lifecycleStatus" NOT IN ('ARCHIVED', 'CANCELLED')
      AND EXISTS (
        SELECT 1 FROM "DriveEligibleDepartment" ode
        WHERE ode."driveId" = odr.id AND ode."departmentId" = ${department}
      )
      AND odr."applicationStartDate" <= NOW()
      AND COALESCE(odc."applicationDeadline", odr."applicationDeadline") >= NOW()
  )`;
}
