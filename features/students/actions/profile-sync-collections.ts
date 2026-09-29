"use server";

import { logSafeError } from "@/lib/security/safe-errors";

import { afterStudentProfileSave } from "../domain/after-profile-save";
import { z } from "zod";
import { requireStudent } from "@/lib/auth";
import { markAttached, releaseReplaced, resolveStudentFileFields } from "@/lib/files/stored-files";
import { prisma } from "@/lib/prisma";
import {
  certificationSchema,
  experienceSchema,
  projectSchema,
} from "../schemas/profile";
import { actionErrorMessage } from "../utils/action-error";
import { PublicError } from "@/lib/security/safe-errors";

export interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * The profile sections that repeat (projects, experience, certifications) are
 * edited as a whole list and saved with one "Save changes" button, so each
 * action below reconciles the submitted list against what is stored: rows with
 * a known id are updated, rows without one are created, and anything the
 * student removed from the form is deleted.
 *
 * Every reconcile is scoped to the caller's own studentId, so an id belonging
 * to another student can never be updated or deleted.
 */

const withId = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({ id: z.string().nullable().optional() }).and(schema);

const syncProjectsSchema = z.object({
  projects: z.array(withId(projectSchema)),
});

const syncExperiencesSchema = z.object({
  experiences: z.array(withId(experienceSchema)),
});

const syncCertificationsSchema = z.object({
  certifications: z.array(withId(certificationSchema)),
});

export type SyncProjectsInput = z.infer<typeof syncProjectsSchema>;
export type SyncExperiencesInput = z.infer<typeof syncExperiencesSchema>;
export type SyncCertificationsInput = z.infer<typeof syncCertificationsSchema>;

/** Ids still present in the form, so everything else can be deleted. */
function keptIds(rows: { id?: string | null }[]): string[] {
  return rows
    .map((row) => row.id)
    .filter((id): id is string => Boolean(id));
}

function toDate(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function syncProjects(
  input: SyncProjectsInput
): Promise<ActionResult> {
  try {
    const { student } = await requireStudent();
    const { projects } = syncProjectsSchema.parse(input);

    await prisma.$transaction([
      prisma.studentProject.deleteMany({
        where: { studentId: student.id, id: { notIn: keptIds(projects) } },
      }),
      ...projects.map((project) => {
        const data = {
          title: project.title,
          description: project.description,
          technologiesUsed: project.technologiesUsed,
          projectUrl: project.projectUrl || null,
          startDate: toDate(project.startDate) ?? null,
          endDate: toDate(project.endDate) ?? null,
        };

        return project.id
          ? prisma.studentProject.updateMany({
              where: { id: project.id, studentId: student.id },
              data,
            })
          : prisma.studentProject.create({
              data: { ...data, studentId: student.id },
            });
      }),
    ]);

    // Item 7: re-check drive eligibility now; tell the student about new ones.

    await afterStudentProfileSave(student.id);

    return { success: true };
  } catch (error) {
    logSafeError("Sync projects error:", error);
    return {
      success: false,
      error: actionErrorMessage(error, "Failed to save projects. Please try again."),
    };
  }
}

export async function syncExperiences(
  input: SyncExperiencesInput
): Promise<ActionResult> {
  try {
    const { student } = await requireStudent();
    const { experiences } = syncExperiencesSchema.parse(input);

    // SEC-003: each certificate is unchanged, cleared, or a file THIS student
    // uploaded as a certificate. Rows are matched by id within this student.
    const existing = await prisma.studentExperience.findMany({
      where: { studentId: student.id },
      select: { id: true, certificateUrl: true },
    });
    const storedCertificates = new Map(existing.map((row) => [row.id, row.certificateUrl]));
    const { values: certificates, attachIds } = await resolveStudentFileFields({
      studentId: student.id,
      fields: experiences.map((experience) => ({
        submitted: experience.certificateUrl,
        current: experience.id ? storedCertificates.get(experience.id) ?? null : null,
        kind: "EXPERIENCE_CERTIFICATE" as const,
      })),
    });

    await prisma.$transaction(async (tx) => {
      await markAttached(attachIds, new Date(), tx);
      await Promise.all([
      tx.studentExperience.deleteMany({
        where: { studentId: student.id, id: { notIn: keptIds(experiences) } },
      }),
      ...experiences.map((experience, index) => {
        const startDate = toDate(experience.startDate);
        if (!startDate) {
          throw new PublicError("VALIDATION_ERROR", "Start date is required for every experience");
        }

        const data = {
          companyName: experience.companyName,
          role: experience.role,
          description: experience.description,
          startDate,
          endDate: toDate(experience.endDate) ?? null,
          certificateUrl: certificates[index],
        };

        return experience.id
          ? tx.studentExperience.updateMany({
              where: { id: experience.id, studentId: student.id },
              data,
            })
          : tx.studentExperience.create({
              data: { ...data, studentId: student.id },
            });
      }),
      ]);
    });

    // Saved: bind new certificates; delete replaced ones and those of removed
    // experiences.
    await releaseReplaced(Array.from(storedCertificates.values()), certificates);

    // Item 7: re-check drive eligibility now; tell the student about new ones.

    await afterStudentProfileSave(student.id);

    return { success: true };
  } catch (error) {
    logSafeError("Sync experiences error:", error);
    return {
      success: false,
      error: actionErrorMessage(error, "Failed to save experience. Please try again."),
    };
  }
}

export async function syncCertifications(
  input: SyncCertificationsInput
): Promise<ActionResult> {
  try {
    const { student } = await requireStudent();
    const { certifications } = syncCertificationsSchema.parse(input);

    await prisma.$transaction([
      prisma.studentCertification.deleteMany({
        where: {
          studentId: student.id,
          id: { notIn: keptIds(certifications) },
        },
      }),
      ...certifications.map((certification) => {
        const issueDate = toDate(certification.issueDate);
        if (!issueDate) {
          throw new PublicError("VALIDATION_ERROR", "Issue date is required for every certification");
        }

        const data = {
          certificationName: certification.certificationName,
          issuingOrganization: certification.issuingOrganization,
          issueDate,
          expiryDate: toDate(certification.expiryDate) ?? null,
          credentialUrl: certification.credentialUrl || null,
        };

        return certification.id
          ? prisma.studentCertification.updateMany({
              where: { id: certification.id, studentId: student.id },
              data,
            })
          : prisma.studentCertification.create({
              data: { ...data, studentId: student.id },
            });
      }),
    ]);

    // Item 7: re-check drive eligibility now; tell the student about new ones.

    await afterStudentProfileSave(student.id);

    return { success: true };
  } catch (error) {
    logSafeError("Sync certifications error:", error);
    return {
      success: false,
      error: actionErrorMessage(error, "Failed to save certifications. Please try again."),
    };
  }
}
