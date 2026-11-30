/**
 * SAMPLE DATA for the roadmap Part 2 previews. Everything here is fictional
 * and lives only in memory: nothing is read from or written to the database.
 * When a feature is built for real, its page swaps the function below for a
 * query and keeps the same component.
 *
 * Dates are relative to `now`, so the previews always look current.
 */
import type { SkillAssertion, EvidenceKind } from "../domain/skill-lifecycle";
import type { ConsentEvent, ConsentPurpose } from "../domain/consent-ledger";
import type { ReviewState } from "../domain/review-workflow";
import type { ScheduleEvent } from "../domain/schedule-clash";

const dayFrom = (now: Date) => (n: number, hourUtc = 4) => {
  const date = new Date(now.getTime() + n * 86_400_000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
};

// ---------------------------------------------------------------------------
// 2.1 Skill evidence
// ---------------------------------------------------------------------------

const EVIDENCE_TEMPLATES: { kind: EvidenceKind; title: (skill: string) => string }[] = [
  { kind: "CERTIFICATE", title: (skill) => `${skill} certification — Demo Skills Academy` },
  { kind: "PROJECT", title: (skill) => `Campus project built with ${skill}` },
  { kind: "ASSESSMENT", title: (skill) => `${skill} mock assessment — 82%` },
  { kind: "MENTOR", title: () => "Attested by faculty mentor Prof. Deshpande" },
  { kind: "INTERNSHIP", title: (skill) => `Used ${skill} during summer internship` },
];

/** Gives each of the student's real skill names a sample lifecycle position. */
export function sampleSkillAssertions(skillNames: string[], now: Date): SkillAssertion[] {
  const day = dayFrom(now);
  const names = skillNames.length ? skillNames : ["Java", "Python", "SQL", "React", "Communication"];
  return names.map((skillName, index) => {
    const template = EVIDENCE_TEMPLATES[index % EVIDENCE_TEMPLATES.length];
    const evidence = (status: "ACTIVE" | "REVOKED" = "ACTIVE") => [
      { id: `ev-${index}`, kind: template.kind, title: template.title(skillName), addedAt: day(-40 + index), status },
    ];
    switch (index % 6) {
      case 0:
        return {
          skillName, observed: true, evidence: evidence(),
          verification: {
            verifiedAt: day(-20), expiresAt: day(345), verifier: "Prof. Anil Kulkarni", method: "Certificate checked with issuer",
            confidence: "HIGH", rationale: "Issuer portal confirmed the certificate ID and the student's name.", revokedAt: null,
          },
        };
      case 1:
        return { skillName, observed: true, evidence: evidence(), verification: null };
      case 2:
        return { skillName, observed: true, evidence: [], verification: null };
      case 3:
        return {
          skillName, observed: true, evidence: evidence(),
          verification: {
            verifiedAt: day(-400), expiresAt: day(-35), verifier: "Prof. Sunita Joshi", method: "Mock assessment score",
            confidence: "MEDIUM", rationale: "Scored above the 75% bar on the department assessment.", revokedAt: null,
          },
        };
      case 4:
        return {
          skillName, observed: false, evidence: evidence(),
          verification: {
            verifiedAt: day(-15), expiresAt: day(18), verifier: "Prof. Anil Kulkarni", method: "Mentor attestation",
            confidence: "MEDIUM", rationale: "Mentor observed the skill over a semester-long project.", revokedAt: null,
          },
        };
      default:
        return { skillName, observed: false, evidence: [], verification: null };
    }
  });
}

export interface VerificationRequest {
  id: string;
  studentName: string;
  rollNumber: string;
  skillName: string;
  evidenceKind: EvidenceKind;
  evidenceTitle: string;
  submittedAt: Date;
  claimedSince: Date;
}

export function sampleVerificationQueue(now: Date): VerificationRequest[] {
  const day = dayFrom(now);
  const rows: [string, string, string, EvidenceKind, string, number][] = [
    ["Ananya Patil", "COMP002", "Python", "CERTIFICATE", "Python for Data Science — Demo Skills Academy", -1],
    ["Rohan Joshi", "COMP003", "React", "GITHUB", "github.com/rohan-demo/expense-splitter (public repo)", -2],
    ["Isha Nair", "COMP004", "SQL", "ASSESSMENT", "Department SQL assessment — 88%", -2],
    ["Kabir Iyer", "COMP005", "Machine Learning", "PROJECT", "Crop Disease Detector (final-year project)", -4],
    ["Meera Rao", "COMP006", "Leadership", "MENTOR", "Attested by Prof. Deshpande (coding club lead)", -5],
    ["Arjun Gupta", "COMP007", "Docker", "INTERNSHIP", "Internship letter — Greenfield Software", -6],
  ];
  return rows.map(([studentName, rollNumber, skillName, evidenceKind, evidenceTitle, offset], index) => ({
    id: `vr-${index}`, studentName, rollNumber, skillName, evidenceKind, evidenceTitle,
    submittedAt: day(offset, 6 + index), claimedSince: day(offset - 60),
  }));
}

// ---------------------------------------------------------------------------
// 2.2 Consent and data rights
// ---------------------------------------------------------------------------

export const CONSENT_PURPOSES: ConsentPurpose[] = [
  {
    id: "placement", label: "Campus placement processing", noticeVersion: "v3", required: true,
    description: "Use your profile and academic record to check eligibility and process applications for campus drives.",
  },
  {
    id: "recruiter-share", label: "Share profile with recruiters", noticeVersion: "v2",
    description: "Let approved recruiters of drives you apply to see your verified skills and the fields the college allows.",
  },
  {
    id: "github", label: "Import evidence from GitHub", noticeVersion: "v1",
    description: "Read repository names, languages and commit counts (never your code) to suggest skill evidence.",
  },
  {
    id: "assessments", label: "Use mock-assessment results", noticeVersion: "v1",
    description: "Use your mock assessment scores as evidence for skills and to suggest learning paths.",
  },
  {
    id: "research", label: "Anonymous placement research", noticeVersion: "v1",
    description: "Include your data, with your identity removed, in the college's placement outcome research.",
  },
];

export function sampleConsentEvents(now: Date): ConsentEvent[] {
  const day = dayFrom(now);
  return [
    { purposeId: "placement", action: "GRANTED", at: day(-150), noticeVersion: "v2", by: "You" },
    { purposeId: "recruiter-share", action: "GRANTED", at: day(-120), noticeVersion: "v2", by: "You" },
    { purposeId: "github", action: "GRANTED", at: day(-60), noticeVersion: "v1", by: "You" },
    { purposeId: "github", action: "WITHDRAWN", at: day(-8), noticeVersion: "v1", by: "You" },
    { purposeId: "assessments", action: "GRANTED", at: day(-30), noticeVersion: "v1", by: "You" },
  ];
}

export type DataRequestType = "ACCESS" | "CORRECTION" | "EXPORT" | "DELETION";
export type DataRequestStatus = "SUBMITTED" | "IN_PROGRESS" | "COMPLETED" | "REJECTED";

export interface DataRightsRequest {
  id: string;
  studentName: string;
  department: string;
  type: DataRequestType;
  detail: string;
  submittedAt: Date;
  dueAt: Date;
  owner: string | null;
  status: DataRequestStatus;
}

export const DATA_REQUEST_LABELS: Record<DataRequestType, string> = {
  ACCESS: "See my data",
  CORRECTION: "Correct my data",
  EXPORT: "Export my data",
  DELETION: "Delete my data",
};

export function sampleDataRequests(now: Date, studentName = "Aarav Kulkarni"): DataRightsRequest[] {
  const day = dayFrom(now);
  return [
    { id: "dr-1", studentName, department: "COMP", type: "EXPORT", detail: "Copy of my profile and applications.", submittedAt: day(-3), dueAt: day(27), owner: "Dr. Shalini Rao", status: "IN_PROGRESS" },
    { id: "dr-2", studentName: "Sneha Shinde", department: "IT", type: "CORRECTION", detail: "12th board name is wrong (should be CBSE).", submittedAt: day(-9), dueAt: day(21), owner: "Prof. Sunita Joshi", status: "IN_PROGRESS" },
    { id: "dr-3", studentName: "Vihaan Mehta", department: "EXTC", type: "DELETION", detail: "Remove my uploaded internship letter.", submittedAt: day(-2), dueAt: day(28), owner: null, status: "SUBMITTED" },
    { id: "dr-4", studentName: "Priya Pawar", department: "MECH", type: "ACCESS", detail: "Which recruiters have seen my profile?", submittedAt: day(-25), dueAt: day(5), owner: "Dr. Shalini Rao", status: "COMPLETED" },
    { id: "dr-5", studentName: "Aditya Chavan", department: "COMP", type: "DELETION", detail: "Delete my whole account.", submittedAt: day(-12), dueAt: day(18), owner: "Dr. Shalini Rao", status: "REJECTED" },
  ];
}

export const RETENTION_POLICY = [
  { data: "Placement applications and snapshots", keep: "7 years after graduation", basis: "Accreditation and audit" },
  { data: "Uploaded evidence files", keep: "Until graduation + 1 year", basis: "Consent (withdrawable)" },
  { data: "GitHub-derived metadata", keep: "Until consent is withdrawn", basis: "Consent (withdrawable)" },
  { data: "Audit log", keep: "Permanent", basis: "Legal obligation" },
];

// ---------------------------------------------------------------------------
// 2.3 Eligibility appeals
// ---------------------------------------------------------------------------

export interface EligibilityAppeal {
  id: string;
  studentName: string;
  rollNumber: string;
  drive: string;
  criterion: string;
  studentValue: string;
  explanation: string;
  submittedAt: Date;
  state: ReviewState;
  reviewer: string | null;
  resolution: string | null;
  /** The decision record the appeal is about. */
  decision: { policyRevision: string; ruleHash: string; evaluatedAt: Date; inputs: Record<string, string>; reasonCodes: string[] };
}

export function sampleAppeals(now: Date, studentName = "Aarav Kulkarni"): EligibilityAppeal[] {
  const day = dayFrom(now);
  return [
    {
      id: "ap-1", studentName, rollNumber: "COMP001", drive: "BluePeak Fintech — Full Stack Developer",
      criterion: "CGPA ≥ 8.0", studentValue: "7.96",
      explanation: "My semester 6 revaluation raised my SGPA; the updated grade card is uploaded but not yet verified.",
      submittedAt: day(-2), state: "PROPOSED", reviewer: null, resolution: null,
      decision: {
        policyRevision: "BluePeak FSD · COMP rules r2", ruleHash: "a41f9c02", evaluatedAt: day(-2),
        inputs: { CGPA: "7.96", "Active backlogs": "0", Batch: "2023-27", "Academic record": "Self-reported, v4" },
        reasonCodes: ["BELOW_CGPA"],
      },
    },
    {
      id: "ap-2", studentName: "Kabir Iyer", rollNumber: "COMP005", drive: "Vertex Robotics — Embedded Systems Engineer",
      criterion: "12th percentage ≥ 70%", studentValue: "Diploma student",
      explanation: "I am a lateral-entry diploma student; the drive asks for 12th marks which I do not have.",
      submittedAt: day(-6), state: "APPROVED", reviewer: "Prof. Anil Kulkarni",
      resolution: "Referred to the Super Admin: the rule should accept a diploma percentage. The rule set will be revised; your record is unchanged.",
      decision: {
        policyRevision: "Vertex ESE · COMP rules r1", ruleHash: "77be1d40", evaluatedAt: day(-6),
        inputs: { "Entry type": "Diploma", "Diploma %": "81.4", "12th %": "not on record" },
        reasonCodes: ["CRITERIA_NOT_MET"],
      },
    },
    {
      id: "ap-3", studentName: "Meera Rao", rollNumber: "COMP006", drive: "Nimbus Cloud Systems — Software Engineer Trainee",
      criterion: "Active backlogs ≤ 0", studentValue: "1",
      explanation: "The backlog was cleared in the supplementary exam.",
      submittedAt: day(-10), state: "REJECTED", reviewer: "Prof. Anil Kulkarni",
      resolution: "Supplementary results are not published yet; the rule was applied correctly. Update your record once results are out.",
      decision: {
        policyRevision: "Nimbus SET · COMP rules r1", ruleHash: "3c0e5aa9", evaluatedAt: day(-10),
        inputs: { CGPA: "7.4", "Active backlogs": "1" },
        reasonCodes: ["ACTIVE_BACKLOG_LIMIT"],
      },
    },
  ];
}

// ---------------------------------------------------------------------------
// 2.4 Metric dictionary and cohort outcomes
// ---------------------------------------------------------------------------

export interface MetricDefinition {
  name: string;
  formula: string;
  denominator: string;
  population: string;
  window: string;
  source: string;
  owner: string;
  status: "APPROVED" | "DRAFT" | "BLOCKED";
  /** Share of the population with the input recorded, 0-100, or null if not collected. */
  coverage: number | null;
}

export const METRIC_DICTIONARY: MetricDefinition[] = [
  { name: "Placement rate", formula: "Placed ÷ eligible pool", denominator: "Eligible pool", population: "Final-year, opted in or placed", window: "Academic year", source: "StudentPlacement", owner: "TPO", status: "APPROVED", coverage: 100 },
  { name: "Participation rate", formula: "Applied ÷ eligible pool", denominator: "Eligible pool", population: "Final-year, opted in or placed", window: "Academic year", source: "DriveApplication", owner: "TPO", status: "APPROVED", coverage: 100 },
  { name: "Median package", formula: "Median of active placement packages", denominator: "Placed students with a package", population: "Placed students", window: "Academic year", source: "StudentPlacement.packageOffered (INR LPA)", owner: "TPO", status: "APPROVED", coverage: 92 },
  { name: "Higher studies rate", formula: "Admitted to higher studies ÷ graduating", denominator: "Graduating students", population: "Graduating batch", window: "Batch", source: "Student outcome record", owner: "Accreditation cell", status: "DRAFT", coverage: 41 },
  { name: "Verified skill coverage", formula: "Students with ≥ 3 verified skills ÷ eligible pool", denominator: "Eligible pool", population: "Final-year", window: "As of date", source: "SkillVerification", owner: "Department admins", status: "BLOCKED", coverage: null },
  { name: "Skill-gap closure", formula: "Gaps closed after an intervention ÷ gaps at baseline", denominator: "Gaps at baseline", population: "Intervention cohort", window: "Intervention period", source: "Learning paths", owner: "Training cell", status: "BLOCKED", coverage: null },
];

export interface DepartmentOutcome {
  department: string;
  graduating: number;
  placed: number;
  higherStudies: number;
  entrepreneurship: number;
  notRecorded: number;
}

export const SAMPLE_OUTCOMES: DepartmentOutcome[] = [
  { department: "COMP", graduating: 120, placed: 86, higherStudies: 14, entrepreneurship: 3, notRecorded: 17 },
  { department: "IT", graduating: 96, placed: 64, higherStudies: 10, entrepreneurship: 2, notRecorded: 20 },
  { department: "EXTC", graduating: 88, placed: 47, higherStudies: 18, entrepreneurship: 1, notRecorded: 22 },
  { department: "MECH", graduating: 72, placed: 31, higherStudies: 9, entrepreneurship: 4, notRecorded: 28 },
];

// ---------------------------------------------------------------------------
// 2.5 Calendar
// ---------------------------------------------------------------------------

export const RESOURCES = [
  { id: "seminar-a", label: "Seminar Hall A (180 seats)" },
  { id: "seminar-b", label: "Seminar Hall B (120 seats)" },
  { id: "lab-3", label: "Computer Lab 3 (60 systems)" },
  { id: "auditorium", label: "Main Auditorium (600 seats)" },
  { id: "interview-rooms", label: "Interview rooms 1–4" },
];

export function sampleScheduleEvents(now: Date): ScheduleEvent[] {
  const day = dayFrom(now);
  const at = (d: number, hourIst: number, minutes = 0) => {
    const date = day(d, 0);
    date.setUTCHours(hourIst - 5, minutes - 30, 0, 0);
    return date;
  };
  return [
    { id: "ev-1", title: "Nimbus Cloud — pre-placement talk", kind: "PRE_PLACEMENT_TALK", start: at(1, 10), end: at(1, 11, 30), resourceIds: ["seminar-a"], departmentCodes: ["COMP", "IT"] },
    { id: "ev-2", title: "Quantra Analytics — online assessment", kind: "ASSESSMENT", start: at(2, 9), end: at(2, 11), resourceIds: ["lab-3"], departmentCodes: ["COMP", "IT", "EXTC"] },
    { id: "ev-3", title: "Vertex Robotics — aptitude test", kind: "ASSESSMENT", start: at(2, 14), end: at(2, 15, 30), resourceIds: ["seminar-b"], departmentCodes: ["EXTC", "MECH", "COMP"] },
    { id: "ev-4", title: "BluePeak Fintech — technical interviews", kind: "INTERVIEW", start: at(4, 10), end: at(4, 17), resourceIds: ["interview-rooms"], departmentCodes: ["COMP", "IT"] },
    { id: "ev-5", title: "Orion Mobility — company visit", kind: "COMPANY_VISIT", start: at(6, 11), end: at(6, 13), resourceIds: ["auditorium"], departmentCodes: ["MECH", "EXTC"] },
    { id: "ev-6", title: "Kestrel Logistics — offer rollout", kind: "OFFER", start: at(7, 15), end: at(7, 16), resourceIds: ["seminar-a"], departmentCodes: ["COMP", "IT", "EXTC", "MECH"] },
  ];
}

// ---------------------------------------------------------------------------
// 2.6 Institutions (multi-college)
// ---------------------------------------------------------------------------

export const SAMPLE_TENANTS = [
  { name: "Sahyadri Institute of Technology", code: "SIT", status: "LIVE", students: 1240, departments: 4, admins: 5, isolation: "Passed" },
  { name: "Konkan College of Engineering", code: "KCE", status: "PILOT", students: 0, departments: 3, admins: 2, isolation: "Pending" },
  { name: "Deccan Polytechnic", code: "DPT", status: "INVITED", students: 0, departments: 0, admins: 1, isolation: "Not run" },
] as const;

export const TENANT_MIGRATION_STEPS = [
  { step: "Expand", detail: "Add nullable institutionId to 38 tenant-owned tables", done: true },
  { step: "Backfill", detail: "Point every existing row at Sahyadri Institute of Technology", done: true },
  { step: "Dual-validate", detail: "Compare tenant-scoped and legacy queries on every read", done: true },
  { step: "Switch", detail: "Reads and writes require the session's tenant", done: false },
  { step: "Contract", detail: "Make institutionId NOT NULL and add foreign keys", done: false },
];

export const ISOLATION_SUITE = [
  { area: "Student profile reads", own: "Pass", other: "Pass" },
  { area: "Drive lists and detail", own: "Pass", other: "Pass" },
  { area: "Applications and snapshots", own: "Pass", other: "Pass" },
  { area: "Exports (CSV / Excel)", own: "Pass", other: "Pass" },
  { area: "Private files (/api/files)", own: "Pass", other: "Pending" },
  { area: "Notifications fan-out", own: "Pass", other: "Pending" },
  { area: "Background jobs", own: "Pending", other: "Pending" },
];

// ---------------------------------------------------------------------------
// 2.7 Approvals
// ---------------------------------------------------------------------------

export interface ProposedAction {
  id: string;
  title: string;
  detail: string;
  proposedBy: string;
  proposerKind: "AI_AGENT" | "STAFF";
  affects: string;
  evidence: string[];
  state: ReviewState;
  decidedBy: string | null;
  reason: string | null;
  proposedAt: Date;
  model: string | null;
}

export function sampleProposals(now: Date): ProposedAction[] {
  const day = dayFrom(now);
  return [
    {
      id: "pa-1", title: "Shortlist 14 applicants for BluePeak technical interviews",
      detail: "Move 14 of 21 applicants from Application to Technical Interview.",
      proposedBy: "Shortlisting assistant", proposerKind: "AI_AGENT", affects: "14 students · BluePeak Fintech",
      evidence: ["Coding round scores ≥ 65/100", "Verified React or Node.js skill", "Ranking factors attached per student"],
      state: "PROPOSED", decidedBy: null, reason: null, proposedAt: day(-1), model: "assistant v0.3 · prompt r7",
    },
    {
      id: "pa-2", title: "Extend Quantra Analytics deadline by 2 days",
      detail: "Three students reported the portal was down on the last day.",
      proposedBy: "Prof. Sunita Joshi", proposerKind: "STAFF", affects: "All IT applicants · Quantra Analytics",
      evidence: ["Support tickets #118, #121, #122"], state: "PROPOSED", decidedBy: null, reason: null, proposedAt: day(-1), model: null,
    },
    {
      id: "pa-3", title: "Mark Rohan Joshi as Selected at Kestrel Logistics",
      detail: "Offer letter received from the company's HR.",
      proposedBy: "Prof. Anil Kulkarni", proposerKind: "STAFF", affects: "1 student · Kestrel Logistics",
      evidence: ["Offer letter PDF (private file)"], state: "APPROVED", decidedBy: "Dr. Shalini Rao", reason: null, proposedAt: day(-4), model: null,
    },
    {
      id: "pa-4", title: "Flag 6 students as at-risk of not being placed",
      detail: "Forecast suggests low placement probability for 6 students.",
      proposedBy: "Placement forecast agent", proposerKind: "AI_AGENT", affects: "6 students · COMP",
      evidence: ["Forecast v0.1 (not yet validated against a baseline)"], state: "REJECTED", decidedBy: "Dr. Shalini Rao",
      reason: "Forecast has not passed the fairness review; students are never labelled by a model alone.", proposedAt: day(-6), model: "forecast v0.1",
    },
  ];
}

// ---------------------------------------------------------------------------
// 2.8 Accreditation report packs
// ---------------------------------------------------------------------------

export interface ReportPackVersion {
  id: string;
  template: string;
  period: string;
  departments: string;
  generatedBy: string;
  generatedAt: Date;
  coverage: string;
  signedOff: string | null;
}

export const PACK_TEMPLATES = [
  { id: "naac-c5", label: "NAAC Criterion 5.2 — placement and progression" },
  { id: "nba-sar", label: "NBA SAR — Criterion 4 (students' performance)" },
  { id: "nirf", label: "NIRF — Graduation outcomes (GO)" },
];

export function samplePackVersions(now: Date): ReportPackVersion[] {
  const day = dayFrom(now);
  return [
    { id: "rp-3", template: "NAAC Criterion 5.2 — placement and progression", period: "2025–26", departments: "All", generatedBy: "Dr. Shalini Rao", generatedAt: day(-12), coverage: "Placement 100% · Higher studies 41% · Package 92%", signedOff: "IQAC coordinator" },
    { id: "rp-2", template: "NBA SAR — Criterion 4 (students' performance)", period: "2025–26", departments: "COMP, IT", generatedBy: "Dr. Shalini Rao", generatedAt: day(-40), coverage: "Placement 100% · Higher studies 38%", signedOff: null },
    { id: "rp-1", template: "NIRF — Graduation outcomes (GO)", period: "2024–25", departments: "All", generatedBy: "Dr. Shalini Rao", generatedAt: day(-210), coverage: "Placement 100% · Median salary 88%", signedOff: "Principal" },
  ];
}
