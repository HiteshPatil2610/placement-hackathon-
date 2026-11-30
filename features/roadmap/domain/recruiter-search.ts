/**
 * Recruiter candidate search (roadmap 3.9).
 *
 * A recruiter sees only students who applied to a drive their organisation
 * holds an active grant for, who consented to sharing, and only the fields
 * the college approved. Filtering uses *verified* skills; each result says
 * why it matched, and there is no hidden ranking score.
 *
 * Pure.
 */

export interface CandidateRecord {
  id: string;
  name: string;
  department: string;
  cgpa: number;
  email: string;
  phone: string;
  appliedDriveIds: string[];
  verifiedSkills: string[];
  claimedSkills: string[];
  consentToShare: boolean;
}

export interface RecruiterGrant {
  driveId: string;
  revokedAt: Date | null;
}

export type SharedField = "name" | "department" | "cgpa" | "email" | "phone";

export interface CandidateView {
  id: string;
  fields: Partial<Record<SharedField, string>>;
  verifiedSkills: string[];
  reasons: string[];
}

export function searchCandidates(
  candidates: CandidateRecord[],
  grants: RecruiterGrant[],
  approvedFields: SharedField[],
  requiredSkills: string[]
): CandidateView[] {
  const liveDrives = new Set(grants.filter((grant) => !grant.revokedAt).map((grant) => grant.driveId));
  const wanted = requiredSkills.map((skill) => skill.toLowerCase());

  return candidates
    .filter((candidate) => candidate.consentToShare && candidate.appliedDriveIds.some((id) => liveDrives.has(id)))
    .filter((candidate) => {
      const verified = candidate.verifiedSkills.map((skill) => skill.toLowerCase());
      return wanted.every((skill) => verified.includes(skill));
    })
    .map((candidate) => {
      const all: Record<SharedField, string> = {
        name: candidate.name,
        department: candidate.department,
        cgpa: candidate.cgpa.toFixed(2),
        email: candidate.email,
        phone: candidate.phone,
      };
      return {
        id: candidate.id,
        fields: Object.fromEntries(approvedFields.map((field) => [field, all[field]])) as CandidateView["fields"],
        verifiedSkills: candidate.verifiedSkills,
        reasons: [
          "Applied to a drive your organisation is granted",
          ...(requiredSkills.length ? [`Verified: ${requiredSkills.join(", ")}`] : []),
        ],
      };
    })
    .sort((a, b) => (a.fields.name ?? a.id).localeCompare(b.fields.name ?? b.id));
}
