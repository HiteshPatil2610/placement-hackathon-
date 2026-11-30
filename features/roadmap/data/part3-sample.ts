/**
 * SAMPLE DATA for the roadmap Part 3 previews. Fictional, in memory only;
 * nothing is read from or written to the database. Each page swaps the
 * function it uses for a real query when the feature is built.
 */
import type { TaxonomyEntry } from "../domain/skill-taxonomy";
import type { RoleRequirement } from "../domain/skill-gap";
import type { QuestionSetVersion } from "../domain/mock-assessment";
import type { GroupCount } from "../domain/cohort-stats";
import type { CompanyContact } from "../domain/outreach-recipients";
import type { CandidateRecord } from "../domain/recruiter-search";

const dayFrom = (now: Date) => (n: number) => new Date(now.getTime() + n * 86_400_000);

// ---------------------------------------------------------------------------
// 3.2 Taxonomy
// ---------------------------------------------------------------------------

export const TAXONOMY: TaxonomyEntry[] = [
  { id: "java", name: "Java", category: "Programming", aliases: ["Core Java", "J2SE"] },
  { id: "python", name: "Python", category: "Programming", aliases: ["Python3", "py"] },
  { id: "cpp", name: "C++", category: "Programming", aliases: ["CPP", "C plus plus"] },
  { id: "js", name: "JavaScript", category: "Programming", aliases: ["JS", "ECMAScript"] },
  { id: "ts", name: "TypeScript", category: "Programming", aliases: ["TS"] },
  { id: "dsa", name: "Data Structures", category: "Programming", aliases: ["DSA", "Data Structures and Algorithms"] },
  { id: "react", name: "React", category: "Web", aliases: ["ReactJS", "React.js"] },
  { id: "node", name: "Node.js", category: "Web", aliases: ["NodeJS", "Node"] },
  { id: "spring", name: "Spring Boot", category: "Web", aliases: ["Spring", "SpringBoot"] },
  { id: "flutter", name: "Flutter", category: "Web", aliases: ["Dart Flutter"] },
  { id: "sql", name: "SQL", category: "Data", aliases: ["MySQL", "PostgreSQL", "Structured Query Language"] },
  { id: "ml", name: "Machine Learning", category: "Data", aliases: ["ML", "Deep Learning"] },
  { id: "powerbi", name: "Power BI", category: "Data", aliases: ["PowerBI"] },
  { id: "docker", name: "Docker", category: "Cloud & DevOps", aliases: ["Containers"] },
  { id: "aws", name: "AWS", category: "Cloud & DevOps", aliases: ["Amazon Web Services"] },
  { id: "git", name: "Git", category: "Cloud & DevOps", aliases: ["GitHub", "Version control"] },
  { id: "verilog", name: "Verilog", category: "Core engineering", aliases: ["SystemVerilog", "HDL"] },
  { id: "embedded", name: "Embedded C", category: "Core engineering", aliases: ["Microcontrollers", "Firmware"] },
  { id: "cad", name: "CAD", category: "Core engineering", aliases: ["AutoCAD", "SolidWorks"] },
  { id: "communication", name: "Communication", category: "Professional", aliases: ["Communication skills"] },
  { id: "teamwork", name: "Teamwork", category: "Professional", aliases: ["Collaboration"] },
  { id: "leadership", name: "Leadership", category: "Professional", aliases: [] },
  { id: "problem", name: "Problem Solving", category: "Professional", aliases: ["Analytical thinking"] },
];

// ---------------------------------------------------------------------------
// 3.1 GitHub and external evidence
// ---------------------------------------------------------------------------

export interface GithubRepo {
  id: string;
  name: string;
  language: string;
  stars: number;
  commitsByYou: number;
  lastPush: Date;
  isPrivate: boolean;
  suggestedSkills: string[];
}

export function sampleGithubRepos(now: Date, handle: string): GithubRepo[] {
  const day = dayFrom(now);
  return [
    { id: "r1", name: `${handle}/campus-event-finder`, language: "TypeScript", stars: 14, commitsByYou: 86, lastPush: day(-6), isPrivate: false, suggestedSkills: ["React", "Node.js", "TypeScript"] },
    { id: "r2", name: `${handle}/expense-splitter`, language: "TypeScript", stars: 5, commitsByYou: 41, lastPush: day(-30), isPrivate: false, suggestedSkills: ["React", "SQL"] },
    { id: "r3", name: `${handle}/dsa-practice`, language: "Java", stars: 2, commitsByYou: 212, lastPush: day(-2), isPrivate: false, suggestedSkills: ["Java", "Data Structures"] },
    { id: "r4", name: `${handle}/crop-disease-detector`, language: "Python", stars: 23, commitsByYou: 64, lastPush: day(-90), isPrivate: false, suggestedSkills: ["Python", "Machine Learning"] },
    { id: "r5", name: `${handle}/dotfiles`, language: "Shell", stars: 0, commitsByYou: 12, lastPush: day(-200), isPrivate: false, suggestedSkills: [] },
    { id: "r6", name: `${handle}/internship-notes`, language: "Markdown", stars: 0, commitsByYou: 9, lastPush: day(-120), isPrivate: true, suggestedSkills: [] },
  ];
}

export const OTHER_SOURCES = [
  { id: "leetcode", name: "LeetCode", status: "Feasibility check", note: "No approved API yet. Upload a profile screenshot or contest certificate as evidence meanwhile." },
  { id: "hackerrank", name: "HackerRank", status: "Feasibility check", note: "Certificates can be uploaded as evidence today." },
  { id: "kaggle", name: "Kaggle", status: "Planned", note: "Competition results as Data skill evidence." },
  { id: "manual", name: "Upload or mentor attestation", status: "Available", note: "For students without public code: certificates, project reports, or a faculty mentor's attestation." },
];

// ---------------------------------------------------------------------------
// 3.3 Target roles and learning paths
// ---------------------------------------------------------------------------

export interface TargetRole {
  id: string;
  company: string;
  role: string;
  source: string;
  snapshotDate: Date;
  requirements: RoleRequirement[];
}

export function sampleTargetRoles(now: Date): TargetRole[] {
  const day = dayFrom(now);
  return [
    {
      id: "nimbus-set", company: "Nimbus Cloud Systems", role: "Software Engineer Trainee", source: "JD approved by the TPO", snapshotDate: day(-14),
      requirements: [
        { skill: "Java", weight: 3 }, { skill: "Data Structures", weight: 3 }, { skill: "SQL", weight: 2 },
        { skill: "Spring Boot", weight: 2 }, { skill: "Git", weight: 1 }, { skill: "Communication", weight: 1 },
      ],
    },
    {
      id: "bluepeak-fsd", company: "BluePeak Fintech", role: "Full Stack Developer", source: "JD approved by the TPO", snapshotDate: day(-10),
      requirements: [
        { skill: "React", weight: 3 }, { skill: "Node.js", weight: 3 }, { skill: "TypeScript", weight: 2 },
        { skill: "SQL", weight: 2 }, { skill: "Docker", weight: 1 }, { skill: "AWS", weight: 1 },
      ],
    },
    {
      id: "quantra-da", company: "Quantra Analytics", role: "Data Analyst", source: "Recruiter hiring brief", snapshotDate: day(-20),
      requirements: [
        { skill: "SQL", weight: 3 }, { skill: "Python", weight: 3 }, { skill: "Power BI", weight: 2 },
        { skill: "Machine Learning", weight: 1 }, { skill: "Communication", weight: 2 },
      ],
    },
  ];
}

/** A learning task per skill: each produces evidence, not just a ticked box. */
export const LEARNING_TASKS: Record<string, { task: string; evidence: string; hours: number }> = {
  Java: { task: "Solve 30 collection-framework problems and push them to a repo", evidence: "GitHub repository", hours: 12 },
  "Data Structures": { task: "Complete the department DSA mock and score ≥ 70%", evidence: "Assessment result", hours: 10 },
  SQL: { task: "Build a small reporting database with 10 non-trivial queries", evidence: "Project + SQL assessment", hours: 8 },
  "Spring Boot": { task: "Build a REST API with authentication and tests", evidence: "GitHub repository", hours: 16 },
  Git: { task: "Contribute a pull request to an open-source or club project", evidence: "Merged PR link", hours: 4 },
  Communication: { task: "Present your final-year project in the department seminar", evidence: "Mentor attestation", hours: 3 },
  React: { task: "Ship a 3-page React app with routing and forms", evidence: "GitHub repository", hours: 14 },
  "Node.js": { task: "Write an Express API backed by PostgreSQL", evidence: "GitHub repository", hours: 12 },
  TypeScript: { task: "Convert an existing JS project to strict TypeScript", evidence: "GitHub repository", hours: 8 },
  Docker: { task: "Containerise your project with a Dockerfile and compose file", evidence: "GitHub repository", hours: 4 },
  AWS: { task: "Earn the cloud practitioner certificate", evidence: "Certificate", hours: 20 },
  Python: { task: "Complete the Python for data analysis module and its quiz", evidence: "Assessment result", hours: 10 },
  "Power BI": { task: "Publish a dashboard from a public dataset", evidence: "Project report", hours: 6 },
  "Machine Learning": { task: "Train and evaluate a classifier on a public dataset", evidence: "GitHub repository", hours: 15 },
};

// ---------------------------------------------------------------------------
// 3.4 Mock drive
// ---------------------------------------------------------------------------

export const MOCK_QUESTION_SET: QuestionSetVersion = {
  id: "Campus mock drive", version: 3,
  questions: [
    { id: "a1", round: "Aptitude", topic: "Percentages", prompt: "A price rises 20% and then falls 20%. The net change is:", options: ["0%", "4% decrease", "4% increase", "2% decrease"], answerIndex: 1, explanation: "1.2 × 0.8 = 0.96, so the price is 4% lower." },
    { id: "a2", round: "Aptitude", topic: "Time & work", prompt: "A finishes a job in 10 days, B in 15 days. Together they take:", options: ["5 days", "6 days", "7.5 days", "12.5 days"], answerIndex: 1, explanation: "1/10 + 1/15 = 1/6 of the job per day." },
    { id: "a3", round: "Aptitude", topic: "Ratios", prompt: "Divide ₹1,200 in the ratio 3 : 5. The larger share is:", options: ["₹450", "₹600", "₹720", "₹750"], answerIndex: 3, explanation: "5/8 of 1,200 = 750." },
    { id: "a4", round: "Aptitude", topic: "Percentages", prompt: "40% of a number is 72. The number is:", options: ["160", "180", "200", "288"], answerIndex: 1, explanation: "72 ÷ 0.4 = 180." },
    { id: "a5", round: "Aptitude", topic: "Logical reasoning", prompt: "All coders are learners. Some learners are designers. Which must be true?", options: ["All designers are coders", "Some coders are designers", "All coders are learners", "No designer is a coder"], answerIndex: 2, explanation: "Only the given premise is certain; the others do not follow." },
    { id: "t1", round: "Technical", topic: "SQL", prompt: "Which clause filters groups after aggregation?", options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"], answerIndex: 1, explanation: "WHERE filters rows before grouping; HAVING filters groups after." },
    { id: "t2", round: "Technical", topic: "OOP", prompt: "Which principle lets a subclass be used wherever its parent is expected?", options: ["Encapsulation", "Liskov substitution", "Abstraction", "Composition"], answerIndex: 1, explanation: "Liskov substitution: subtypes must be usable as their base type." },
    { id: "t3", round: "Technical", topic: "Operating systems", prompt: "A deadlock requires all of these EXCEPT:", options: ["Mutual exclusion", "Hold and wait", "Pre-emption", "Circular wait"], answerIndex: 2, explanation: "Deadlock needs *no* pre-emption; pre-emption breaks it." },
    { id: "t4", round: "Technical", topic: "SQL", prompt: "A primary key column can contain:", options: ["Duplicates", "NULLs", "Unique, non-null values", "Only integers"], answerIndex: 2, explanation: "A primary key is unique and not null; it can be any type." },
    { id: "c1", round: "Coding concepts", topic: "Complexity", prompt: "Binary search on a sorted array of n items is:", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], answerIndex: 1, explanation: "It halves the search space each step." },
    { id: "c2", round: "Coding concepts", topic: "Data structures", prompt: "Which structure gives O(1) average lookup by key?", options: ["Linked list", "Hash map", "Binary heap", "Sorted array"], answerIndex: 1, explanation: "Hashing locates a bucket in constant time on average." },
    { id: "c3", round: "Coding concepts", topic: "Data structures", prompt: "Undo/redo in an editor is most naturally built with:", options: ["Queues", "Stacks", "Graphs", "Heaps"], answerIndex: 1, explanation: "The last action is undone first: last in, first out." },
  ],
};

export const TOPIC_TO_SKILL: Record<string, string> = {
  SQL: "SQL", OOP: "Java", "Operating systems": "Data Structures", Complexity: "Data Structures", "Data structures": "Data Structures",
  Percentages: "Problem Solving", "Time & work": "Problem Solving", Ratios: "Problem Solving", "Logical reasoning": "Problem Solving",
};

// ---------------------------------------------------------------------------
// 3.5 Interventions
// ---------------------------------------------------------------------------

export interface Intervention {
  id: string;
  name: string;
  kind: "Workshop" | "Mentor group" | "Project sprint";
  createdBy: string;
  start: Date;
  end: Date;
  assigned: number;
  participated: number;
  completed: number;
  targetSkill: string;
  baselineVerified: number;
  followUpVerified: number | null;
  placedAfter: number | null;
}

export function sampleInterventions(now: Date): Intervention[] {
  const day = dayFrom(now);
  return [
    { id: "iv-1", name: "SQL for placements bootcamp", kind: "Workshop", createdBy: "Prof. Anil Kulkarni", start: day(-60), end: day(-46), assigned: 42, participated: 38, completed: 31, targetSkill: "SQL", baselineVerified: 9, followUpVerified: 24, placedAfter: 11 },
    { id: "iv-2", name: "Spring Boot project sprint", kind: "Project sprint", createdBy: "Prof. Anil Kulkarni", start: day(-25), end: day(-4), assigned: 18, participated: 15, completed: 12, targetSkill: "Spring Boot", baselineVerified: 2, followUpVerified: 9, placedAfter: null },
    { id: "iv-3", name: "Mock interview mentor groups", kind: "Mentor group", createdBy: "Prof. Sunita Joshi", start: day(-5), end: day(20), assigned: 24, participated: 19, completed: 0, targetSkill: "Communication", baselineVerified: 6, followUpVerified: null, placedAfter: null },
    { id: "iv-4", name: "Docker basics (pilot)", kind: "Workshop", createdBy: "Prof. Anil Kulkarni", start: day(-30), end: day(-28), assigned: 4, participated: 4, completed: 3, targetSkill: "Docker", baselineVerified: 0, followUpVerified: 2, placedAfter: null },
  ];
}

export const COHORT_GAPS = [
  { skill: "Spring Boot", role: "Nimbus SET", students: 64, missing: 41, claimedOnly: 15 },
  { skill: "SQL", role: "Quantra DA", students: 58, missing: 12, claimedOnly: 27 },
  { skill: "Node.js", role: "BluePeak FSD", students: 40, missing: 22, claimedOnly: 9 },
  { skill: "Power BI", role: "Quantra DA", students: 58, missing: 49, claimedOnly: 3 },
  { skill: "Docker", role: "BluePeak FSD", students: 40, missing: 33, claimedOnly: 4 },
];

// ---------------------------------------------------------------------------
// 3.6 Industry demand signals
// ---------------------------------------------------------------------------

export interface DemandSignal {
  id: string;
  phrase: string;
  mappedTo: string | null;
  confidence: number;
  source: string;
  sourceDate: Date;
  role: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

export function sampleDemandSignals(now: Date): DemandSignal[] {
  const day = dayFrom(now);
  return [
    { id: "ds-1", phrase: "experience with ReactJS and hooks", mappedTo: "React", confidence: 0.96, source: "BluePeak Fintech JD", sourceDate: day(-10), role: "Full Stack Developer", status: "PENDING" },
    { id: "ds-2", phrase: "containerisation (Docker/K8s)", mappedTo: "Docker", confidence: 0.88, source: "BluePeak Fintech JD", sourceDate: day(-10), role: "Full Stack Developer", status: "PENDING" },
    { id: "ds-3", phrase: "PostgreSQL query tuning", mappedTo: "SQL", confidence: 0.91, source: "Nimbus Cloud JD", sourceDate: day(-14), role: "Software Engineer Trainee", status: "APPROVED" },
    { id: "ds-4", phrase: "dashboarding in PowerBI or Tableau", mappedTo: "Power BI", confidence: 0.74, source: "Quantra Analytics brief", sourceDate: day(-20), role: "Data Analyst", status: "PENDING" },
    { id: "ds-5", phrase: "exposure to GenAI tooling", mappedTo: null, confidence: 0.42, source: "Helix Health Tech JD", sourceDate: day(-3), role: "Associate Software Engineer", status: "PENDING" },
    { id: "ds-6", phrase: "UVM testbench development", mappedTo: "Verilog", confidence: 0.67, source: "Sapphire Semiconductors JD", sourceDate: day(-40), role: "Design Verification Engineer", status: "PENDING" },
  ];
}

export const DEMAND_TREND = [
  { skill: "React", periods: [6, 9, 13] },
  { skill: "SQL", periods: [14, 15, 17] },
  { skill: "Java", periods: [12, 11, 11] },
  { skill: "Docker", periods: [2, 5, 8] },
  { skill: "Power BI", periods: [1, 3, 4] },
];
export const TREND_PERIODS = ["Jul–Aug", "Sep–Oct", "Nov"];

// ---------------------------------------------------------------------------
// 3.7 Forecast
// ---------------------------------------------------------------------------

export const FORECAST_ROWS = [
  { department: "COMP", eligible: 112, placedSoFar: 61, low: 82, high: 94, coverage: "Assessment 88% · Verified skills 64%" },
  { department: "IT", eligible: 88, placedSoFar: 43, low: 60, high: 74, coverage: "Assessment 81% · Verified skills 52%" },
  { department: "EXTC", eligible: 79, placedSoFar: 29, low: 40, high: 55, coverage: "Assessment 70% · Verified skills 38%" },
  { department: "MECH", eligible: 66, placedSoFar: 18, low: 25, high: 39, coverage: "Assessment 59% · Verified skills 21%" },
];

export const MODEL_CARD = {
  target: "Placed by 31 May (end of season), per eligible final-year student",
  window: "Trained on 2022–23 to 2024–25 cohorts; tested on 2025–26 (held out)",
  model: "Gradient-boosted trees v0.4 · features dataset r6",
  baseline: "Last year's department placement rate",
  results: [
    { metric: "Brier score (lower is better)", model: "0.162", baseline: "0.197" },
    { metric: "Calibration error", model: "3.1%", baseline: "6.8%" },
    { metric: "Department total error", model: "±4.2 students", baseline: "±9.5 students" },
  ],
  fairness: "Fairness review pending: rates by gender and entry type not yet reviewed",
  limitations: ["MECH has few past cohorts with assessment data", "Off-campus placements are under-recorded", "Not valid for individual decisions"],
};

export interface ForecastReviewItem {
  id: string;
  group: string;
  size: number;
  factors: string[];
  suggestion: string;
  status: "OPEN" | "OUTREACH_PLANNED" | "DISMISSED";
}

export const FORECAST_REVIEW_QUEUE: ForecastReviewItem[] = [
  { id: "fr-1", group: "MECH · no verified skills yet", size: 23, factors: ["No verified technical skill", "No mock assessment attempted"], suggestion: "Invite to the CAD evidence drive and mentor group", status: "OPEN" },
  { id: "fr-2", group: "EXTC · applied to ≤ 1 drive", size: 17, factors: ["Low application count", "Eligible for 5+ open drives"], suggestion: "Officer check-in about drive choices", status: "OPEN" },
  { id: "fr-3", group: "IT · active backlog", size: 9, factors: ["Ineligible for 70% of drives", "Supplementary exam pending"], suggestion: "Share supplementary exam support", status: "OUTREACH_PLANNED" },
];

// ---------------------------------------------------------------------------
// 3.8 AI drafts
// ---------------------------------------------------------------------------

export interface DraftQuestion {
  id: string;
  role: string;
  question: string;
  rationale: string;
  model: string;
  status: "DRAFT" | "APPROVED" | "REJECTED";
}

export const AI_DRAFT_QUESTIONS: DraftQuestion[] = [
  { id: "dq-1", role: "Full Stack Developer (BluePeak)", question: "Walk me through how you would design an idempotent payment-confirmation API.", rationale: "JD stresses payments reliability", model: "drafting assistant v0.2 · prompt r4", status: "DRAFT" },
  { id: "dq-2", role: "Full Stack Developer (BluePeak)", question: "How would you find and fix a React component that re-renders too often?", rationale: "React performance is listed in the JD", model: "drafting assistant v0.2 · prompt r4", status: "DRAFT" },
  { id: "dq-3", role: "Data Analyst (Quantra)", question: "Explain how you would detect seasonality in daily sales data.", rationale: "Retail analytics clients", model: "drafting assistant v0.2 · prompt r4", status: "DRAFT" },
  { id: "dq-4", role: "Software Engineer Trainee (Nimbus)", question: "What happens, step by step, when you type a URL into a browser?", rationale: "Generic fundamentals question", model: "drafting assistant v0.2 · prompt r4", status: "APPROVED" },
];

export const QUESTION_BANK_VERSIONS = [
  { set: "Campus mock drive", version: 3, questions: 12, status: "Published", usedBy: 146, note: "Immutable: used in attempts" },
  { set: "Campus mock drive", version: 4, questions: 15, status: "Draft", usedBy: 0, note: "Adds 3 SQL questions" },
  { set: "Core engineering aptitude", version: 1, questions: 10, status: "Published", usedBy: 38, note: "Immutable: used in attempts" },
];

// ---------------------------------------------------------------------------
// 3.9 Recruiters
// ---------------------------------------------------------------------------

export const RECRUITER_ORGS = [
  { id: "org-bluepeak", name: "BluePeak Fintech", members: ["Neha Kapoor (Talent lead)", "Rahul Sen (Engineering manager)"], grants: [{ driveId: "bluepeak-fsd", drive: "Full Stack Developer", grantedBy: "Dr. Shalini Rao", revokedAt: null as Date | null }] },
  { id: "org-nimbus", name: "Nimbus Cloud Systems", members: ["Farah Ali (Campus recruiter)"], grants: [{ driveId: "nimbus-set", drive: "Software Engineer Trainee", grantedBy: "Dr. Shalini Rao", revokedAt: null as Date | null }] },
];

export const SAMPLE_CANDIDATES: CandidateRecord[] = [
  { id: "c1", name: "Aarav Kulkarni", department: "COMP", cgpa: 8.7, email: "aarav.kulkarni@demo.campushire.test", phone: "+91 98200 00000", appliedDriveIds: ["bluepeak-fsd", "nimbus-set"], verifiedSkills: ["React", "Node.js", "Java", "SQL"], claimedSkills: ["Docker"], consentToShare: true },
  { id: "c2", name: "Ananya Patil", department: "COMP", cgpa: 8.1, email: "ananya.patil@demo.campushire.test", phone: "+91 98200 07919", appliedDriveIds: ["bluepeak-fsd"], verifiedSkills: ["React", "TypeScript"], claimedSkills: ["Node.js"], consentToShare: true },
  { id: "c3", name: "Rohan Joshi", department: "COMP", cgpa: 7.6, email: "rohan.joshi@demo.campushire.test", phone: "+91 98200 15838", appliedDriveIds: ["nimbus-set"], verifiedSkills: ["Java", "Data Structures"], claimedSkills: ["Spring Boot"], consentToShare: true },
  { id: "c4", name: "Isha Nair", department: "IT", cgpa: 8.4, email: "isha.nair@demo.campushire.test", phone: "+91 98200 23757", appliedDriveIds: ["bluepeak-fsd"], verifiedSkills: ["Node.js", "SQL", "React"], claimedSkills: [], consentToShare: false },
  { id: "c5", name: "Kabir Iyer", department: "IT", cgpa: 8.9, email: "kabir.iyer@demo.campushire.test", phone: "+91 98200 31676", appliedDriveIds: ["bluepeak-fsd", "nimbus-set"], verifiedSkills: ["React", "Node.js", "Docker"], claimedSkills: ["AWS"], consentToShare: true },
  { id: "c6", name: "Meera Rao", department: "COMP", cgpa: 7.9, email: "meera.rao@demo.campushire.test", phone: "+91 98200 39595", appliedDriveIds: ["quantra-da"], verifiedSkills: ["SQL", "Python"], claimedSkills: [], consentToShare: true },
];

// ---------------------------------------------------------------------------
// 3.10 Outreach
// ---------------------------------------------------------------------------

export const COMPANY_CONTACTS: CompanyContact[] = [
  { id: "ct-1", company: "Nimbus Cloud Systems", name: "Farah Ali", email: "farah.ali@nimbus.example", segment: "Product", optedOut: false, hardBounced: false },
  { id: "ct-2", company: "BluePeak Fintech", name: "Neha Kapoor", email: "neha.k@bluepeak.example", segment: "Fintech", optedOut: false, hardBounced: false },
  { id: "ct-3", company: "Quantra Analytics", name: "Vivek Shah", email: "vivek@quantra.example", segment: "Analytics", optedOut: false, hardBounced: false },
  { id: "ct-4", company: "Orion Mobility", name: "Leena Das", email: "leena.das@orion.example", segment: "Core engineering", optedOut: false, hardBounced: false },
  { id: "ct-5", company: "Vertex Robotics", name: "Arun Pillai", email: "arun@vertex.example", segment: "Core engineering", optedOut: true, hardBounced: false },
  { id: "ct-6", company: "Kestrel Logistics", name: "HR Desk", email: "careers@kestrel.example", segment: "IT services", optedOut: false, hardBounced: true },
  { id: "ct-7", company: "Helix Health Tech", name: "Sana Qureshi", email: "sana@helix.example", segment: "Product", optedOut: false, hardBounced: false },
  { id: "ct-8", company: "Helix Health Tech", name: "Talent team", email: "SANA@helix.example", segment: "Product", optedOut: false, hardBounced: false },
  { id: "ct-9", company: "Cobalt Infotech", name: "Placement desk", email: "campus@cobalt.example", segment: "IT services", optedOut: false, hardBounced: false },
  { id: "ct-10", company: "Sapphire Semiconductors", name: "Dev Menon", email: "dev.menon@sapphire.example", segment: "Core engineering", optedOut: false, hardBounced: false },
];

export const SUPPRESSION_LIST = ["campus@cobalt.example"];

export const EMAIL_TEMPLATES = [
  { id: "invite-2026", name: "Campus season invitation 2026–27", version: "v2", subject: "Recruit from Sahyadri Institute of Technology — season 2026–27", body: "Dear {{name}},\n\nOur 2027 batch ({{eligible}} eligible students across COMP, IT, EXTC and MECH) is ready for the placement season. We would be glad to host {{company}} for a campus drive between January and March.\n\nWarm regards,\nTraining & Placement Cell" },
  { id: "thanks", name: "Thank you after a drive", version: "v1", subject: "Thank you for recruiting at SIT", body: "Dear {{name}},\n\nThank you for visiting our campus. We would value your feedback on the drive.\n\nTraining & Placement Cell" },
];

export function sampleCampaigns(now: Date) {
  const day = dayFrom(now);
  return [
    { id: "camp-24", name: "Mid-season invitation", template: "Campus season invitation 2026–27 v1", sentAt: day(-21), sent: 42, delivered: 40, bounced: 2, replied: 9, sentBy: "Dr. Shalini Rao" },
    { id: "camp-23", name: "Thank-you notes, Sept drives", template: "Thank you after a drive v1", sentAt: day(-60), sent: 11, delivered: 11, bounced: 0, replied: 4, sentBy: "Dr. Shalini Rao" },
  ];
}

export function sampleReplies(now: Date) {
  const day = dayFrom(now);
  return [
    { company: "Quantra Analytics", from: "vivek@quantra.example", at: day(-18), excerpt: "Interested in a February slot for 2 roles…" },
    { company: "Helix Health Tech", from: "sana@helix.example", at: day(-15), excerpt: "Please share the batch skill summary…" },
    { company: "Orion Mobility", from: "leena.das@orion.example", at: day(-12), excerpt: "We can come in the second week of January…" },
  ];
}

// ---------------------------------------------------------------------------
// 3.11 Fairness
// ---------------------------------------------------------------------------

export const FAIRNESS_GOVERNANCE = {
  approvedGroups: ["Gender (self-reported)", "Entry type (regular / lateral)"],
  metric: "Selection rate: selected ÷ applied, per drive stage",
  minimumCell: 10,
  threshold: "Ratio below 0.80 of the highest group opens a review",
  retention: "Aggregates kept 5 years; no student-level export",
  owner: "Institutional fairness committee (approved 12 Nov 2026)",
};

export const FAIRNESS_COUNTS: Record<string, Record<string, GroupCount[]>> = {
  "Shortlisted after test": {
    "Gender (self-reported)": [
      { group: "Women", selected: 61, total: 140 },
      { group: "Men", selected: 92, total: 196 },
      { group: "Non-binary / other", selected: 3, total: 6 },
      { group: "Not stated", selected: 9, total: 22 },
    ],
    "Entry type (regular / lateral)": [
      { group: "Regular", selected: 141, total: 298 },
      { group: "Lateral (diploma)", selected: 24, total: 66 },
    ],
  },
  "Selected (offer)": {
    "Gender (self-reported)": [
      { group: "Women", selected: 28, total: 140 },
      { group: "Men", selected: 41, total: 196 },
      { group: "Non-binary / other", selected: 1, total: 6 },
      { group: "Not stated", selected: 4, total: 22 },
    ],
    "Entry type (regular / lateral)": [
      { group: "Regular", selected: 64, total: 298 },
      { group: "Lateral (diploma)", selected: 10, total: 66 },
    ],
  },
};
