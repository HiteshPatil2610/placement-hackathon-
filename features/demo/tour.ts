/**
 * The guided demo tour (demo mode only): who to sign in as, what to open,
 * what to try, and the status of every EDTECH roadmap item. Plain data so a
 * test can check that every link points at a page that exists.
 */

export type TourRole = "STUDENT" | "DEPT_ADMIN" | "SUPER_ADMIN";

export interface TourAccount {
  role: TourRole;
  email: string;
  name: string;
  label: string;
  blurb: string;
}

export const TOUR_ACCOUNTS: TourAccount[] = [
  {
    role: "STUDENT", email: "aarav.kulkarni@demo.campushire.test", name: "Aarav Kulkarni", label: "Student · COMP",
    blurb: "Final-year Computer Engineering student, CGPA 8.7, verified academic record.",
  },
  {
    role: "DEPT_ADMIN", email: "comp.tpo@demo.campushire.test", name: "Prof. Anil Kulkarni", label: "Department admin · COMP",
    blurb: "Runs placement for Computer Engineering: drives, applicants, reviews.",
  },
  {
    role: "SUPER_ADMIN", email: "placement.officer@demo.campushire.test", name: "Dr. Shalini Rao", label: "Training & Placement Officer",
    blurb: "Institution-wide view: campus drives, reports, governance.",
  },
];

export type ItemStatus = "REAL" | "PREVIEW";

export interface TourStep {
  title: string;
  role: TourRole;
  href: string;
  /** What to look at or try, in one or two sentences. */
  tryThis: string;
  roadmap: string | null;
  status: ItemStatus;
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: "A student's eligible drives", role: "STUDENT", href: "/student-dashboard/drives", roadmap: null, status: "REAL",
    tryThis: "Only drives Aarav qualifies for are listed: eligibility is decided on the server against his own record.",
  },
  {
    title: "Why am I (not) eligible?", role: "STUDENT", href: "/student-dashboard/drives", roadmap: "1.1", status: "REAL",
    tryThis: "Open any drive: the checklist shows each criterion, his value, and what is missing or provisional.",
  },
  {
    title: "One-click resume", role: "STUDENT", href: "/student-dashboard/resume-builder", roadmap: "1.2", status: "REAL",
    tryThis: "A placement-cell template filled from the saved profile. Download PDF saves it through the print dialog.",
  },
  {
    title: "Mock drive with a score report", role: "STUDENT", href: "/student-dashboard/self-assessment", roadmap: "3.4", status: "PREVIEW",
    tryThis: "Take the 10-question timed test, submit, and read the report by round and topic.",
  },
  {
    title: "Skill gaps for a target role", role: "STUDENT", href: "/student-dashboard/learning-path", roadmap: "3.3", status: "PREVIEW",
    tryThis: "Switch the target role: only verified skills count as met, and every gap comes with a task that produces evidence.",
  },
  {
    title: "Consent you can see and withdraw", role: "STUDENT", href: "/student-dashboard/privacy", roadmap: "2.2", status: "PREVIEW",
    tryThis: "Toggle GitHub import and watch the history grow. Try switching off the required placement consent.",
  },
  {
    title: "Department dashboard and applicants", role: "DEPT_ADMIN", href: "/admin-dashboard", roadmap: null, status: "REAL",
    tryThis: "Action items for applications waiting at the first stage, then open a drive's Applications tab.",
  },
  {
    title: "Placement report in Excel", role: "DEPT_ADMIN", href: "/admin-dashboard/reports", roadmap: "1.3", status: "REAL",
    tryThis: "Filter by batch, then Download report: every rate in the file names its denominator.",
  },
  {
    title: "Calendar that refuses clashes", role: "DEPT_ADMIN", href: "/admin-dashboard/calendar", roadmap: "2.5", status: "PREVIEW",
    tryThis: "Schedule an event in Seminar Hall A tomorrow 10–11 am: it clashes with the Nimbus talk and needs a reason to override.",
  },
  {
    title: "Human approval for AI suggestions", role: "DEPT_ADMIN", href: "/admin-dashboard/approvals", roadmap: "2.7", status: "PREVIEW",
    tryThis: "The shortlisting assistant proposes 14 students. Rejecting needs a reason; approving then carrying out is audited.",
  },
  {
    title: "Recruiters see only what you allow", role: "SUPER_ADMIN", href: "/super-admin-dashboard/recruiters", roadmap: "3.9", status: "PREVIEW",
    tryThis: "Filter on verified Docker, untick fields, then revoke the grant: the search empties at once.",
  },
  {
    title: "Fairness monitoring", role: "SUPER_ADMIN", href: "/super-admin-dashboard/fairness", roadmap: "3.11", status: "PREVIEW",
    tryThis: "Switch to Selected (offer) by entry type: a gap opens a review case. It is never treated as proof, and never changes a result.",
  },
  {
    title: "Metrics with their definitions", role: "SUPER_ADMIN", href: "/super-admin-dashboard/analytics", roadmap: "2.4", status: "PREVIEW",
    tryThis: "Every metric has a formula, denominator and owner. Missing outcomes are shown as missing, not zero.",
  },
];

export interface RoadmapItem {
  id: string;
  title: string;
  status: ItemStatus;
  role: TourRole;
  href: string;
}

/** Every item in the EDTECH implementation plan and where to see it. */
export const ROADMAP_ITEMS: RoadmapItem[] = [
  { id: "1.1", title: "Eligibility explanations and decision history", status: "REAL", role: "STUDENT", href: "/student-dashboard/drives" },
  { id: "1.2", title: "Profile-based resume PDF", status: "REAL", role: "STUDENT", href: "/student-dashboard/resume-builder" },
  { id: "1.3", title: "Operational reports and Excel export", status: "REAL", role: "DEPT_ADMIN", href: "/admin-dashboard/reports" },
  { id: "2.1", title: "Skill evidence and verification", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/skill-evidence" },
  { id: "2.2", title: "Consent and data rights", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/privacy" },
  { id: "2.3", title: "Eligibility appeals", status: "PREVIEW", role: "DEPT_ADMIN", href: "/admin-dashboard/appeals" },
  { id: "2.4", title: "Cohort analytics and metric dictionary", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/analytics" },
  { id: "2.5", title: "Drive calendar with clash prevention", status: "PREVIEW", role: "DEPT_ADMIN", href: "/admin-dashboard/calendar" },
  { id: "2.6", title: "Multi-college tenants", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/institutions" },
  { id: "2.7", title: "Human review and approvals", status: "PREVIEW", role: "DEPT_ADMIN", href: "/admin-dashboard/approvals" },
  { id: "2.8", title: "Accreditation report packs", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/accreditation" },
  { id: "3.1", title: "GitHub and external evidence", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/connected-accounts" },
  { id: "3.2", title: "Verified skill graph and credentials", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/skill-graph" },
  { id: "3.3", title: "Skill gaps and learning paths", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/learning-path" },
  { id: "3.4", title: "Mock drive and score report", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/self-assessment" },
  { id: "3.5", title: "Cohort interventions", status: "PREVIEW", role: "DEPT_ADMIN", href: "/admin-dashboard/interventions" },
  { id: "3.6", title: "Industry skill-demand agent", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/skill-demand" },
  { id: "3.7", title: "Predictive placement analytics", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/forecast" },
  { id: "3.8", title: "AI question drafting and profile assistance", status: "PREVIEW", role: "STUDENT", href: "/student-dashboard/ai-analyzer" },
  { id: "3.9", title: "Recruiter workspace", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/recruiters" },
  { id: "3.10", title: "Company CRM and outreach", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/outreach" },
  { id: "3.11", title: "Fairness monitoring", status: "PREVIEW", role: "SUPER_ADMIN", href: "/super-admin-dashboard/fairness" },
];

/** The role a path belongs to, from its first segment. */
export function roleForPath(href: string): TourRole | null {
  if (href.startsWith("/student-dashboard")) return "STUDENT";
  if (href.startsWith("/admin-dashboard")) return "DEPT_ADMIN";
  if (href.startsWith("/super-admin-dashboard")) return "SUPER_ADMIN";
  return null;
}

/**
 * A safe post-sign-in destination: a same-site path only. Anything else (an
 * absolute URL, a protocol-relative "//host", a backslash trick) is refused.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n]/.test(value)) return null;
  return value;
}
