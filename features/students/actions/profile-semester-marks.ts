"use server";

import { logSafeError } from "@/lib/security/safe-errors";

import { afterStudentProfileSave } from "../domain/after-profile-save";
import { requireStudent } from "@/lib/auth";
import { markAttached, releaseReplaced, resolveStudentFileFields } from "@/lib/files/stored-files";
import { prisma } from "@/lib/prisma";
import {
  semesterMarksSchema,
  type SemesterMarksInput,
} from "../schemas/profile";
import {
  cgpaConsistencyProblem,
  semesterResultProblem,
} from "../domain/academic-standing";
import { actionErrorMessage } from "../utils/action-error";
import { createAuditLogInTransaction, AuditAction, AuditEntityType } from "@/lib/audit";

export interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Upsert semester SGPA marks for the authenticated student.
 *
 * Only finished semesters can have a result: from the first semester the
 * student studied here (3 for lateral entry) up to one below their current
 * semester — a semester-7 student records 1–6, never 7. Entry type and the
 * current semester are re-read from the stored record here; the client's
 * copy is never the authority. The profile form saves the academic record
 * (with the current semester) first, then calls this.
 *
 * Once every finished semester has an SGPA, the stored CGPA must lie between
 * the lowest and highest of them (a weighted average always does).
 */
export async function updateSemesterMarks(
  input: SemesterMarksInput
): Promise<ActionResult> {
  try {
    const { student, user } = await requireStudent();
    const validated = semesterMarksSchema.parse(input);

    // Entry type lives on Student, set at registration.
    const owner = await prisma.student.findUniqueOrThrow({
      where: { id: student.id },
      select: {
        entryType: true,
        academic: { select: { currentSemester: true, currentCGPA: true, version: true, verificationStatus: true, dataSource: true } },
        semesterMarks: { select: { semester: true, sgpa: true, isVerified: true, gradeCardUrl: true } },
      },
    });

    if (!owner.academic) {
      if (validated.marks.length === 0) return { success: true };
      return {
        success: false,
        error: "Save your current semester before adding semester results.",
      };
    }

    const academic = owner.academic;
    const { currentSemester, currentCGPA } = academic;
    for (const mark of validated.marks) {
      const problem = semesterResultProblem(owner.entryType, currentSemester, mark.semester);
      if (problem) return { success: false, error: problem };
    }

    const inconsistency = cgpaConsistencyProblem(
      owner.entryType,
      currentSemester,
      currentCGPA,
      validated.marks
    );
    if (inconsistency) return { success: false, error: inconsistency };

    const submittedSemesters = validated.marks.map((mark) => mark.semester);

    // SEC-003: each grade card is unchanged, cleared, or a file THIS student
    // uploaded as a grade card.
    const storedCards = new Map(owner.semesterMarks.map((row) => [row.semester, row.gradeCardUrl]));
    const { values: gradeCards, attachIds } = await resolveStudentFileFields({
      studentId: student.id,
      fields: validated.marks.map((mark) => ({
        submitted: mark.gradeCardUrl,
        current: storedCards.get(mark.semester) ?? null,
        kind: "GRADE_CARD" as const,
      })),
    });

    await prisma.$transaction(async (tx) => {
      await markAttached(attachIds, new Date(), tx);
      await Promise.all([
      // Rows the student removed from the form are dropped, so the saved set
      // always matches what they see.
      tx.semesterMark.deleteMany({
        where: {
          studentId: student.id,
          semester: { notIn: submittedSemesters },
        },
      }),
      ...validated.marks.map((mark, index) =>
        tx.semesterMark.upsert({
          where: {
            studentId_semester: {
              studentId: student.id,
              semester: mark.semester,
            },
          },
          create: {
            studentId: student.id,
            semester: mark.semester,
            sgpa: mark.sgpa,
            gradeCardUrl: gradeCards[index],
          },
          // A student edit invalidates any earlier semester attestation.
          update: {
            sgpa: mark.sgpa,
            gradeCardUrl: gradeCards[index],
            isVerified: false,
          },
        })
      ),
      ]);
      await tx.studentAcademic.update({
        where: { studentId: student.id },
        data: {
          version: { increment: 1 },
          verificationStatus: "SELF_REPORTED",
          dataSource: "STUDENT_SELF_REPORT",
          verifiedVersion: null,
          verifiedAt: null,
          verifiedById: null,
        },
      });
      await tx.semesterMark.updateMany({
        where: { studentId: student.id },
        data: { isVerified: false },
      });
      await createAuditLogInTransaction(tx, {
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.STUDENT_ACADEMIC,
        entityId: student.id,
        metadata: {
          verificationAction: "SEMESTER_MARKS_UPDATE_INVALIDATED",
          oldSource: academic.dataSource,
          newSource: "STUDENT_SELF_REPORT",
          oldStatus: academic.verificationStatus,
          newStatus: "SELF_REPORTED",
          oldVersion: academic.version,
          newVersion: academic.version + 1,
          old: owner.semesterMarks.map((mark) => ({ semester: mark.semester, sgpa: mark.sgpa })),
          new: validated.marks.map((mark) => ({ semester: mark.semester, sgpa: mark.sgpa })),
        },
      }, user.id);
    });

    // Saved: bind new grade cards; delete replaced ones and those of removed
    // semesters.
    await releaseReplaced(Array.from(storedCards.values()), gradeCards);

    // Item 7: re-check drive eligibility now; tell the student about new ones.

    await afterStudentProfileSave(student.id);

    return { success: true };
  } catch (error) {
    logSafeError("Update semester marks error:", error);
    return {
      success: false,
      error: actionErrorMessage(error, "Failed to save semester results. Please try again."),
    };
  }
}
