/**
 * Target-role skill gaps (roadmap 3.3).
 *
 * A requirement counts as met only by a *verified* skill. A skill the
 * student merely claims is shown as "claimed — needs evidence", never as
 * met, and a missing skill is a gap. Gaps are ordered by how much the role
 * weights them, so the learning path starts with what matters most.
 *
 * Deterministic and explainable: every row says why.
 *
 * Pure.
 */

export interface RoleRequirement {
  skill: string;
  /** 1 (nice to have) – 3 (must have). */
  weight: 1 | 2 | 3;
}

export interface StudentSkillStatus {
  skill: string;
  verified: boolean;
}

export type GapStatus = "MET" | "CLAIMED" | "MISSING";

export interface GapRow {
  skill: string;
  weight: 1 | 2 | 3;
  status: GapStatus;
  explanation: string;
}

export interface GapReport {
  rows: GapRow[];
  /** Weighted share of requirements met by verified skills, 0–100. */
  readiness: number;
  gaps: GapRow[];
}

const key = (name: string) => name.toLowerCase().trim();

export function computeSkillGaps(requirements: RoleRequirement[], skills: StudentSkillStatus[]): GapReport {
  const byName = new Map(skills.map((skill) => [key(skill.skill), skill]));
  const rows: GapRow[] = requirements.map((requirement) => {
    const have = byName.get(key(requirement.skill));
    if (have?.verified) {
      return { ...requirement, status: "MET", explanation: `Verified ${requirement.skill} on your profile.` };
    }
    if (have) {
      return {
        ...requirement,
        status: "CLAIMED",
        explanation: `You list ${requirement.skill}, but it is not verified yet. Link evidence to have it count.`,
      };
    }
    return { ...requirement, status: "MISSING", explanation: `${requirement.skill} is not on your profile.` };
  });

  const total = requirements.reduce((sum, requirement) => sum + requirement.weight, 0);
  const met = rows.filter((row) => row.status === "MET").reduce((sum, row) => sum + row.weight, 0);
  const gaps = rows
    .filter((row) => row.status !== "MET")
    // Must-haves first; a claimed skill (one step from met) before a missing one at the same weight.
    .sort((a, b) => b.weight - a.weight || (a.status === "CLAIMED" ? -1 : 1) - (b.status === "CLAIMED" ? -1 : 1));

  return { rows, readiness: total === 0 ? 0 : Math.round((met / total) * 100), gaps };
}
