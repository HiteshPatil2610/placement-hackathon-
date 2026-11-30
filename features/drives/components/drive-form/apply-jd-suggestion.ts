import type { JdField, JdSuggestion } from "../../domain/jd-reader";
import { toStageDrafts, type StageDraft } from "@/features/recruitment/domain/stage-drafts";
import type { DriveFormValues } from "./drive-form-values";

/**
 * How a job description suggestion lands on the drive form, for each role.
 * Pure, so the form and its tests agree: what can be applied, what it shows,
 * and the form values after "Use".
 */

export interface JdApplyContext {
  role: "SUPER_ADMIN" | "DEPARTMENT_ADMIN";
  /** Departments this form can pick (Super Admin), or just the admin's own. */
  departments: { id: string; code: string }[];
  /** Batch (passout) years students hold here. */
  batchYears: number[];
}

export const JD_FIELD_LABELS: Record<JdField, string> = {
  companyName: "Company",
  roleName: "Role",
  package: "Package",
  skills: "Skills",
  minCGPA: "Minimum CGPA",
  maxActiveBacklogs: "Max active backlogs",
  batchYears: "Eligible batches",
  departments: "Branches",
  rounds: "Selection rounds",
  requirements: "Requirements",
  jobDescriptionText: "Job description text",
};

export interface JdPlan {
  /** What the row shows as the value. */
  display: string;
  /** False when this form has no use for it; `reason` says why. */
  applicable: boolean;
  reason?: string;
}

export function planJdSuggestion(suggestion: JdSuggestion, context: JdApplyContext): JdPlan {
  switch (suggestion.field) {
    case "companyName":
    case "roleName":
      return { display: suggestion.value, applicable: true };
    case "skills":
      return { display: suggestion.value.join(", "), applicable: true };
    case "minCGPA":
      return { display: suggestion.value.toFixed(2).replace(/\.?0+$/, ""), applicable: true };
    case "maxActiveBacklogs":
      return { display: String(suggestion.value), applicable: true };
    case "batchYears": {
      const available = suggestion.value.filter((year) => context.batchYears.includes(year));
      const missing = suggestion.value.filter((year) => !context.batchYears.includes(year));
      return {
        display: suggestion.value.join(", "),
        applicable: available.length > 0,
        reason:
          available.length === 0
            ? `No students are in the ${missing.join(", ")} batch here yet, so there is nothing to pick.`
            : missing.length > 0
              ? `${missing.join(", ")} has no students here yet; only ${available.join(", ")} will be ticked.`
              : undefined,
      };
    }
    case "departments": {
      if (suggestion.value.all) {
        return context.role === "SUPER_ADMIN"
          ? { display: "All branches", applicable: true }
          : { display: "All branches", applicable: false, reason: "A department drive reaches your own department only." };
      }
      const { codes, ids } = suggestion.value;
      if (context.role === "DEPARTMENT_ADMIN") {
        const own = context.departments[0];
        const others = codes.filter((code) => code !== own?.code);
        return {
          display: codes.join(", "),
          applicable: false,
          reason: !ids.includes(own?.id ?? "")
            ? `The JD does not name your department (${own?.code ?? "yours"}). Check it is meant for your students.`
            : others.length > 0
              ? `Also names ${others.join(", ")}. A department drive reaches your department only; ask the Super Admin for a central drive.`
              : "Your department: already set.",
        };
      }
      return { display: codes.join(", "), applicable: ids.some((id) => context.departments.some((department) => department.id === id)) };
    }
    case "package":
      return {
        display: suggestion.value.display ? `${suggestion.value.lpa} LPA (shown as ${suggestion.value.display})` : `${suggestion.value.lpa} LPA`,
        applicable: true,
      };
    case "rounds":
      return { display: suggestion.value.map((round) => round.name).join(" → "), applicable: true };
    case "requirements":
      return { display: suggestion.value.join(" · "), applicable: true };
    case "jobDescriptionText":
      return { display: `${suggestion.value.length.toLocaleString("en-IN")} characters`, applicable: true };
  }
}

const splitSkills = (skills: string) =>
  skills
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);

/** The form after "Use". Super Admin rounds become recruitment stages. */
export function applyJdSuggestion(
  values: DriveFormValues,
  suggestion: JdSuggestion,
  context: JdApplyContext
): { values: DriveFormValues; stages?: StageDraft[] } {
  if (!planJdSuggestion(suggestion, context).applicable) return { values };

  switch (suggestion.field) {
    case "companyName":
      return { values: { ...values, companyName: suggestion.value } };
    case "roleName":
      return { values: { ...values, roleName: suggestion.value } };
    case "skills": {
      // Adds to what is there; never a duplicate, whatever the case.
      const current = splitSkills(values.skills);
      const seen = new Set(current.map((skill) => skill.toLowerCase()));
      const added = suggestion.value.filter((skill) => !seen.has(skill.toLowerCase()));
      return { values: { ...values, skills: [...current, ...added].join(", ") } };
    }
    case "minCGPA":
      return { values: { ...values, minCGPA: String(suggestion.value) } };
    case "maxActiveBacklogs":
      return { values: { ...values, maxActiveBacklogs: String(suggestion.value) } };
    case "batchYears":
      return {
        values: {
          ...values,
          batchYears: suggestion.value.filter((year) => context.batchYears.includes(year)).map(String),
        },
      };
    case "departments": {
      if (suggestion.value.all) return { values: { ...values, departmentMode: "ALL", departmentIds: [] } };
      const ids = suggestion.value.ids;
      return {
        values: {
          ...values,
          departmentMode: "SELECTED",
          departmentIds: context.departments.filter((department) => ids.includes(department.id)).map((department) => department.id),
        },
      };
    }
    case "package":
      return {
        values: {
          ...values,
          packageOffered: String(suggestion.value.lpa),
          packageDisplay: suggestion.value.display ?? values.packageDisplay,
        },
      };
    case "rounds": {
      if (context.role === "DEPARTMENT_ADMIN") {
        return { values: { ...values, selectionRounds: suggestion.value.map((round) => round.name) } };
      }
      return {
        values,
        stages: toStageDrafts([
          { name: "Application", stageType: "APPLICATION" },
          ...suggestion.value.map((round) => ({ name: round.name, stageType: round.stageType })),
          { name: "Offer", stageType: "OFFER" },
        ]),
      };
    }
    case "requirements": {
      const lines = values.requirements.split("\n").map((line) => line.trim()).filter(Boolean);
      const added = suggestion.value.filter((line) => !lines.includes(line));
      return { values: { ...values, requirements: [...lines, ...added].join("\n").slice(0, 5000) } };
    }
    case "jobDescriptionText":
      return { values: { ...values, jobDescriptionText: suggestion.value } };
  }
}
