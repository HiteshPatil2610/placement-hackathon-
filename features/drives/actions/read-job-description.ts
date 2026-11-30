"use server";

import { z } from "zod";
import { AuthenticationError, AuthorizationError, requireAnyRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { readJobDescription, type JdReading } from "../domain/jd-reader";

/**
 * Reads a job description for the drive form and returns suggestions.
 *
 * Takes text only: a PDF is turned into text in the admin's browser, so no
 * file is uploaded or stored. Reads nothing private and writes nothing: the
 * admin applies suggestions to the form and saves the drive as usual, where
 * every rule is checked again. Super Admins and department admins only.
 */

/** About 30 pages of text; a JD is far shorter. (Not exported: a "use server" file exports only actions.) */
const JD_INPUT_LIMIT = 60_000;

const inputSchema = z
  .string()
  .trim()
  .min(20, "Paste a little more of the job description (at least a sentence).")
  .max(JD_INPUT_LIMIT, `That is more than ${JD_INPUT_LIMIT.toLocaleString("en-IN")} characters. Paste just the job description.`);

export type ReadJobDescriptionResult =
  | { success: true; reading: JdReading }
  | { success: false; error: string };

export async function readJobDescriptionText(text: string): Promise<ReadJobDescriptionResult> {
  try {
    await requireAnyRole(["SUPER_ADMIN", "DEPT_ADMIN"]);

    const parsed = inputSchema.safeParse(typeof text === "string" ? text : "");
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid text" };

    const [departments, skills] = await Promise.all([
      prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      }),
      prisma.skill.findMany({ where: { status: "APPROVED" }, select: { name: true } }),
    ]);

    const reading = readJobDescription(parsed.data, {
      departments,
      knownSkills: skills.map((skill) => skill.name),
    });
    return { success: true, reading };
  } catch (error) {
    if (error instanceof AuthenticationError || error instanceof AuthorizationError) {
      return { success: false, error: safeClientError(error).message };
    }
    logSafeError("readJobDescriptionText", error);
    return { success: false, error: "Could not read the job description. Try again." };
  }
}
