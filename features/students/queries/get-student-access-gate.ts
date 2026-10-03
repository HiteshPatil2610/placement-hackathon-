import { prisma } from "@/lib/prisma";
import { getMyAccessRequest } from "./get-my-access-request";
import {
  decideStudentAccessGate,
  type StudentAccessGate,
} from "../domain/student-access-gate";

/**
 * The caller's gate state (see `decideStudentAccessGate`). Scoped by userId,
 * which the caller resolves from their session.
 */
export async function getStudentAccessGate(userId: string): Promise<StudentAccessGate> {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (student) return { kind: "open" };
  return decideStudentAccessGate(false, await getMyAccessRequest(userId));
}
