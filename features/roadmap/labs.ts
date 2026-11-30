/**
 * "Labs": every roadmap preview for a role, in one place, so the sidebar
 * carries a single Labs entry instead of a link per preview. Each preview
 * page still exists at its own URL; this is only how people find them.
 */

export type LabsRole = "student" | "admin" | "superadmin";

export interface LabsItem {
  label: string;
  href: string;
  roadmap: string;
  blurb: string;
}

export interface LabsSection {
  title: string;
  items: LabsItem[];
}

export const LABS: Record<LabsRole, LabsSection[]> = {
  student: [
    {
      title: "Prepare",
      items: [
        { label: "Self Assessment", href: "/student-dashboard/self-assessment", roadmap: "3.4", blurb: "A timed mock drive with a report by round and topic." },
        { label: "Learning Path", href: "/student-dashboard/learning-path", roadmap: "3.3", blurb: "What a target role needs, what you're missing, and how to close it." },
        { label: "AI Analyzer", href: "/student-dashboard/ai-analyzer", roadmap: "3.8", blurb: "A profile summary drafted for you, with every sentence linked to its source." },
      ],
    },
    {
      title: "Prove your skills",
      items: [
        { label: "Skill Evidence", href: "/student-dashboard/skill-evidence", roadmap: "2.1", blurb: "Back each skill with evidence and get it verified." },
        { label: "Skill Graph", href: "/student-dashboard/skill-graph", roadmap: "3.2", blurb: "Your skills on the college taxonomy, with what supports each one." },
        { label: "Connected Accounts", href: "/student-dashboard/connected-accounts", roadmap: "3.1", blurb: "Bring in GitHub work as evidence, only with your consent." },
      ],
    },
    {
      title: "Your rights",
      items: [
        { label: "Eligibility Reviews", href: "/student-dashboard/appeals", roadmap: "2.3", blurb: "Ask for a review of an eligibility decision." },
        { label: "Privacy & Consent", href: "/student-dashboard/privacy", roadmap: "2.2", blurb: "Choose how your data is used, and see every change." },
      ],
    },
  ],
  admin: [
    {
      title: "Run the season",
      items: [
        { label: "Drive Calendar", href: "/admin-dashboard/calendar", roadmap: "2.5", blurb: "One calendar for talks, tests and interviews, with clash checks." },
        { label: "Approvals", href: "/admin-dashboard/approvals", roadmap: "2.7", blurb: "Approve staff and AI proposals before anything changes for a student." },
        { label: "Eligibility Appeals", href: "/admin-dashboard/appeals", roadmap: "2.3", blurb: "Review students' requests, with the exact rules and values used." },
      ],
    },
    {
      title: "Skills and training",
      items: [
        { label: "Skill Verification", href: "/admin-dashboard/skill-verification", roadmap: "2.1", blurb: "Check the evidence students link to their skills." },
        { label: "Interventions", href: "/admin-dashboard/interventions", roadmap: "3.5", blurb: "Workshops and mentor groups for the cohort's biggest gaps." },
        { label: "Question Bank", href: "/admin-dashboard/question-bank", roadmap: "3.4 · 3.8", blurb: "Mock-drive question sets and AI-drafted questions to review." },
      ],
    },
  ],
  superadmin: [
    {
      title: "Insight",
      items: [
        { label: "Cohort Analytics", href: "/super-admin-dashboard/analytics", roadmap: "2.4", blurb: "Every metric with its definition; missing data shown as missing." },
        { label: "Placement Forecast", href: "/super-admin-dashboard/forecast", roadmap: "3.7", blurb: "Aggregate forecasts with their uncertainty and limits." },
        { label: "Skill Demand", href: "/super-admin-dashboard/skill-demand", roadmap: "3.6", blurb: "What job descriptions ask for, mapped and approved by people." },
      ],
    },
    {
      title: "Industry",
      items: [
        { label: "Recruiters", href: "/super-admin-dashboard/recruiters", roadmap: "3.9", blurb: "Give companies access to one drive at a time." },
        { label: "Company Outreach", href: "/super-admin-dashboard/outreach", roadmap: "3.10", blurb: "Invite companies, with recipients previewed before sending." },
      ],
    },
    {
      title: "Governance",
      items: [
        { label: "Fairness Monitoring", href: "/super-admin-dashboard/fairness", roadmap: "3.11", blurb: "Outcome rates by approved groups; gaps open a human review." },
        { label: "Accreditation Packs", href: "/super-admin-dashboard/accreditation", roadmap: "2.8", blurb: "Versioned NAAC, NBA and NIRF report packs." },
        { label: "Data Requests", href: "/super-admin-dashboard/data-requests", roadmap: "2.2", blurb: "Students' requests to see, correct or delete their data." },
        { label: "Institutions", href: "/super-admin-dashboard/institutions", roadmap: "2.6", blurb: "Colleges as separate tenants, and the isolation checks." },
      ],
    },
  ],
};

export const LABS_HREF: Record<LabsRole, string> = {
  student: "/student-dashboard/labs",
  admin: "/admin-dashboard/labs",
  superadmin: "/super-admin-dashboard/labs",
};

/** Whether a path is one of a role's Labs pages, so the Labs nav item can show as current. */
export function isLabsPath(role: LabsRole, pathname: string): boolean {
  if (pathname === LABS_HREF[role]) return true;
  return LABS[role].some((section) => section.items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)));
}
