"use server";

import { requireDepartmentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface PendingSkillRow {
  id: string;
  name: string;
  skillType: "TECHNICAL" | "SOFT";
  requestedAt: Date;
  /** Who first typed it, when their record is still around. */
  requestedBy: { name: string | null; rollNumber: string | null; departmentCode: string } | null;
  /** Students in this admin's department who currently hold it. */
  studentCount: number;
}

/**
 * The department admin's review queue (Item 3): every PENDING skill, oldest
 * first — first typed, first reviewed — for skills currently used by students
 * in the admin's department. The catalog itself remains shared.
 */
export async function getPendingSkills(): Promise<PendingSkillRow[]> {
  const { department } = await requireDepartmentAdmin();

  const skills = await prisma.skill.findMany({
    where: { status: "PENDING", studentSkills: { some: { student: { departmentId: department.id } } } },
    orderBy: { createdAt: "asc" },
    include: {
      requestedByStudent: {
        select: { name: true, rollNumber: true, departmentId: true, department: { select: { code: true } } },
      },
      _count: { select: { studentSkills: { where: { student: { departmentId: department.id } } } } },
    },
  });

  return skills.map((skill) => ({
    id: skill.id,
    name: skill.name,
    skillType: skill.skillType,
    requestedAt: skill.createdAt,
    requestedBy: skill.requestedByStudent?.departmentId === department.id
      ? {
          name: skill.requestedByStudent.name,
          rollNumber: skill.requestedByStudent.rollNumber,
          departmentCode: skill.requestedByStudent.department.code,
        }
      : null,
    studentCount: skill._count.studentSkills,
  }));
}
