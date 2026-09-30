"use server";

import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

import { afterStudentProfileSave } from "../domain/after-profile-save";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { profilePhotoSchema, type ProfilePhotoInput } from "../schemas/profile";
import { markAttached, releaseReplaced, resolveStudentFileFields } from "@/lib/files/stored-files";

export interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Update student profile photo URL
 * Called after the photo has been uploaded (privately, SEC-003). Accepts only
 * a reference to a photo THIS student uploaded (or the unchanged current
 * value); the photo it replaces is deleted once the new one is saved.
 */
export async function updateProfilePhoto(input: ProfilePhotoInput): Promise<ActionResult> {
  try {
    // Verify authentication and get student
    const { student } = await requireStudent();

    // Validate input
    const validated = profilePhotoSchema.parse(input);

    const current = student.profilePhotoUrl;
    const {
      values: [photoUrl],
      attachIds,
    } = await resolveStudentFileFields({
      studentId: student.id,
      fields: [{ submitted: validated.photoUrl, current, kind: "PROFILE_PHOTO" }],
    });

    await prisma.$transaction(async (tx) => {
      await markAttached(attachIds, new Date(), tx);
      await tx.student.update({ where: { id: student.id }, data: { profilePhotoUrl: photoUrl } });
    });
    await releaseReplaced([current], [photoUrl]);

    // Item 7: re-check drive eligibility now; tell the student about new ones.

    await afterStudentProfileSave(student.id);

    return { success: true };
  } catch (error) {
    logSafeError("Update profile photo error:", error);

    if (error instanceof Error) {
      return {
        success: false,
        error: safeClientError(error).message,
      };
    }

    return {
      success: false,
      error: "Failed to update profile photo. Please try again.",
    };
  }
}
