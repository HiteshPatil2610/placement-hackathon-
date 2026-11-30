import { batchLabel } from "@/features/students/utils/batch";
import { safeHttpUrl } from "@/lib/security/safe-url";

/**
 * The placement-cell resume (roadmap Part 1.2), built from the student's saved
 * profile.
 *
 * Pure: it takes server-loaded profile rows and returns plain sections in a
 * fixed order. Nothing is generated, rewritten, scored or stored. The
 * student's browser turns the rendered page into a PDF.
 *
 * Only what a recruiter-facing resume needs is included: name, contact,
 * education, skills, projects, experience and certifications. Date of birth,
 * gender, address, marksheets and placement history are deliberately left
 * out. Empty optional sections are omitted rather than printed blank, and a
 * value the student never entered is left out, never shown as "0" or "null".
 * Links are kept only if they are http(s) (SEC-001).
 */

export interface ResumeLink {
  label: string;
  url: string;
}

export interface ResumeEducation {
  title: string;
  institution: string | null;
  period: string | null;
  score: string | null;
}

export interface ResumeEntry {
  title: string;
  subtitle: string | null;
  period: string | null;
  description: string | null;
  url: string | null;
}

export interface ResumeDocument {
  name: string;
  headline: string;
  contact: string[];
  links: ResumeLink[];
  education: ResumeEducation[];
  technicalSkills: string[];
  softSkills: string[];
  projects: ResumeEntry[];
  experience: ResumeEntry[];
  certifications: ResumeEntry[];
}

/** The profile rows the resume reads, and nothing else. */
export interface ResumeSource {
  /** The institution's name from Settings; null when it is still the default. */
  institutionName: string | null;
  student: {
    name: string;
    email: string;
    personalEmail: string | null;
    phoneNumber: string | null;
    linkedinUrl: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
    expectedPassoutYear: number | null;
    entryType: "REGULAR" | "DIPLOMA";
    department: { name: string };
  };
  academic: {
    currentCGPA: number | null;
    tenthPercentage: number;
    tenthBoard: string | null;
    tenthYear: number | null;
    twelfthPercentage: number | null;
    twelfthBoard: string | null;
    twelfthYear: number | null;
    diplomaPercentage: number | null;
    diplomaBoard: string | null;
    diplomaYear: number | null;
  } | null;
  skills: { skillName: string; skillType: "TECHNICAL" | "SOFT" }[];
  projects: {
    title: string;
    description: string;
    technologiesUsed: string;
    projectUrl: string | null;
    startDate: Date | null;
    endDate: Date | null;
  }[];
  experiences: {
    companyName: string;
    role: string;
    description: string;
    startDate: Date;
    endDate: Date | null;
  }[];
  certifications: {
    certificationName: string;
    issuingOrganization: string;
    issueDate: Date;
    credentialUrl: string | null;
  }[];
}

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** "Jun 2025" in Indian English, fixed to UTC so the server's zone cannot shift a month. */
export function formatMonth(date: Date): string {
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatPeriod(start: Date | null, end: Date | null, ongoingLabel = "Present"): string | null {
  if (!start && !end) return null;
  if (start && !end) return `${formatMonth(start)} – ${ongoingLabel}`;
  if (!start && end) return formatMonth(end);
  const from = formatMonth(start!);
  const to = formatMonth(end!);
  return from === to ? from : `${from} – ${to}`;
}

/** Skills stored as free text: split on commas, trimmed, de-duplicated (case-insensitive). */
function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

const percent = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(2)}%`;

export function buildResume(source: ResumeSource): ResumeDocument {
  const { student, academic } = source;

  const contact = uniqueNames(
    [student.email, student.personalEmail, student.phoneNumber].filter(
      (value): value is string => Boolean(clean(value))
    )
  );

  const links: ResumeLink[] = [
    { label: "LinkedIn", url: safeHttpUrl(student.linkedinUrl) },
    { label: "GitHub", url: safeHttpUrl(student.githubUrl) },
    { label: "Portfolio", url: safeHttpUrl(student.portfolioUrl) },
  ].filter((link): link is ResumeLink => link.url !== null);

  const education: ResumeEducation[] = [];
  education.push({
    // The degree's own name is not recorded anywhere, so it is not invented:
    // the department is what the college stores.
    title: student.department.name,
    institution: clean(source.institutionName),
    period: student.expectedPassoutYear ? `Batch ${batchLabel(student.expectedPassoutYear)}` : null,
    score: academic?.currentCGPA != null ? `CGPA ${academic.currentCGPA.toFixed(2)}` : null,
  });
  if (academic) {
    // Only the pre-college branch the student actually has (architecture
    // invariant 11): never a 0% for a record that does not exist.
    if (student.entryType === "DIPLOMA" && academic.diplomaPercentage != null) {
      education.push({
        title: "Diploma",
        institution: clean(academic.diplomaBoard),
        period: academic.diplomaYear ? String(academic.diplomaYear) : null,
        score: percent(academic.diplomaPercentage),
      });
    }
    if (student.entryType === "REGULAR" && academic.twelfthPercentage != null) {
      education.push({
        title: "Class XII",
        institution: clean(academic.twelfthBoard),
        period: academic.twelfthYear ? String(academic.twelfthYear) : null,
        score: percent(academic.twelfthPercentage),
      });
    }
    education.push({
      title: "Class X",
      institution: clean(academic.tenthBoard),
      period: academic.tenthYear ? String(academic.tenthYear) : null,
      score: percent(academic.tenthPercentage),
    });
  }

  return {
    name: student.name.trim(),
    headline: student.department.name,
    contact,
    links,
    education,
    technicalSkills: uniqueNames(source.skills.filter((s) => s.skillType === "TECHNICAL").map((s) => s.skillName)),
    softSkills: uniqueNames(source.skills.filter((s) => s.skillType === "SOFT").map((s) => s.skillName)),
    projects: source.projects.map((project) => ({
      title: project.title.trim(),
      subtitle: clean(project.technologiesUsed),
      period: formatPeriod(project.startDate, project.endDate),
      description: clean(project.description),
      url: safeHttpUrl(project.projectUrl),
    })),
    experience: source.experiences.map((experience) => ({
      title: experience.role.trim(),
      subtitle: clean(experience.companyName),
      period: formatPeriod(experience.startDate, experience.endDate),
      description: clean(experience.description),
      url: null,
    })),
    certifications: source.certifications.map((certification) => ({
      title: certification.certificationName.trim(),
      subtitle: clean(certification.issuingOrganization),
      period: formatMonth(certification.issueDate),
      description: null,
      url: safeHttpUrl(certification.credentialUrl),
    })),
  };
}
