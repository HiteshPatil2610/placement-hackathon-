/**
 * Copy and fixed data for the landing page — one place to edit the words.
 *
 * Product images are real screenshots of CampusHire pages, captured from the
 * running app into `public/landing/screens/`. Anything drawn in HTML on top
 * of them (drive cards, timelines, figures) is an illustration of the flow
 * and is labelled as such on the page.
 */

export const INTRO_VIDEO = {
  src: '/landing/campushire-intro.mp4',
  poster: '/landing/intro-poster.jpg',
} as const;

/** Set once the intro has been watched or skipped; read by `app/page.tsx`. */
export const INTRO_SEEN_COOKIE = 'campushire_intro_seen';

export const CONTACT = {
  title: 'Placement Cell',
  description: 'placement@college.edu · Ext. 402 (Admin Block 2nd Floor)',
} as const;

export interface ProductScreen {
  src: string;
  alt: string;
  /** Browser-bar label: the route the screenshot was taken on. */
  path: string;
  width: number;
  height: number;
}

function screen(file: string, path: string, alt: string): ProductScreen {
  return { src: `/landing/screens/${file}.jpg`, path, alt, width: 1440, height: 900 };
}

/** Real CampusHire pages, one screenshot each (1440×900). */
export const SCREENS = {
  studentDashboard: screen(
    'student-dashboard',
    '/student-dashboard',
    'CampusHire student dashboard: profile completion, eligible drives, notifications and deadlines'
  ),
  studentProfile: screen(
    'student-profile',
    '/student-dashboard/profile',
    'CampusHire student profile with its seven sections and completion percentage'
  ),
  studentDrives: screen(
    'student-drives',
    '/student-dashboard/drives',
    'CampusHire drives page listing only the drives the student is eligible for'
  ),
  studentDriveDetail: screen(
    'student-drive-detail',
    '/student-dashboard/drives',
    'A drive in CampusHire with its package, eligibility, deadline and the apply action'
  ),
  studentApplyReview: screen(
    'student-apply-review',
    '/student-dashboard/drives',
    'CampusHire application review: verified records locked, other details filled in from the profile'
  ),
  studentApplications: screen(
    'student-applications',
    '/student-dashboard/applications',
    'CampusHire applications page showing each application and its current round'
  ),
  studentNotifications: screen(
    'student-notifications',
    '/student-dashboard/notifications',
    'CampusHire notifications: shortlists, round updates and drive deadlines'
  ),
  cellDrives: screen(
    'cell-drives',
    '/super-admin-dashboard/drives',
    'CampusHire central drives workspace: every master drive, its departments and their publishing status'
  ),
  cellPostDrive: screen(
    'cell-post-drive',
    '/super-admin-dashboard/drives/new',
    'Posting a central drive in CampusHire: company, role, package and job description'
  ),
  cellDriveApplications: screen(
    'cell-drive-applications',
    '/super-admin-dashboard/drives',
    'CampusHire applicants for a drive, with each student’s department, CGPA, stage and status'
  ),
  cellReports: screen(
    'cell-reports',
    '/super-admin-dashboard/reports',
    'CampusHire global placement reports: eligible, applied and placed students by department'
  ),
  superAdminDashboard: screen(
    'super-admin-dashboard',
    '/super-admin-dashboard',
    'CampusHire institutional overview: action required, key figures and department comparison'
  ),
} satisfies Record<string, ProductScreen>;

/** Chapters shown in the navbar and the side progress rail. */
export const CHAPTERS = [
  { id: 'product', label: 'Product' },
  { id: 'students', label: 'Students' },
  { id: 'placement-cell', label: 'Placement Cell' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'get-started', label: 'Get started' },
] as const;

export const SCATTERED_TOOLS = [
  { label: 'Excel sheets', x: -38, y: -30, r: -8 },
  { label: 'WhatsApp groups', x: 30, y: -34, r: 6 },
  { label: 'Email threads', x: -44, y: 6, r: 4 },
  { label: 'PDF notices', x: 40, y: 2, r: -5 },
  { label: 'Google Forms', x: -26, y: 34, r: 7 },
  { label: 'Spreadsheets', x: 18, y: 36, r: -6 },
  { label: 'Manual eligibility', x: -8, y: -42, r: 3 },
  { label: 'Interview updates', x: 46, y: -16, r: 9 },
  { label: 'Student records', x: -48, y: -14, r: -4 },
];

export const PROFILE_SECTIONS = [
  'Personal',
  'Academic',
  'Skills & Links',
  'Projects',
  'Experience',
  'Certifications',
  'Preferences',
];

/** What the one profile feeds — every item is a real CampusHire behaviour. */
export const PROFILE_OUTPUTS = [
  'Eligibility for every drive',
  'Application forms, filled for you',
  'An application snapshot',
  'Your placement record',
];

export interface IllustrativeDrive {
  role: string;
  company: string;
  pkg: string;
  /** 0 = filtered out, 1 = eligible, 2 = eligible and relevant. */
  fit: 0 | 1 | 2;
}

/** Illustrative drives for the eligibility scene (names from the promo). */
export const DRIVES: IllustrativeDrive[] = [
  { role: 'Software Engineer', company: 'Northwind Labs', pkg: '₹12 LPA', fit: 2 },
  { role: 'Data Analyst', company: 'Bluepeak Analytics', pkg: '₹8.5 LPA', fit: 2 },
  { role: 'Mechanical Engineer', company: 'Forge Motors', pkg: '₹6.5 LPA', fit: 0 },
  { role: 'Product Designer', company: 'Kite Fintech', pkg: '₹9 LPA', fit: 1 },
  { role: 'Civil Site Engineer', company: 'Arc Infra', pkg: '₹5 LPA', fit: 0 },
  { role: 'Cloud Engineer', company: 'Stratus Systems', pkg: '₹10 LPA', fit: 2 },
  { role: 'Embedded Engineer', company: 'Volt Devices', pkg: '₹7 LPA', fit: 0 },
  { role: 'Sales Associate', company: 'Mercato', pkg: '₹4.5 LPA', fit: 0 },
  { role: 'QA Engineer', company: 'Northwind Labs', pkg: '₹6 LPA', fit: 1 },
  { role: 'Chemical Engineer', company: 'Helix Labs', pkg: '₹6 LPA', fit: 0 },
  { role: 'Site Surveyor', company: 'Arc Infra', pkg: '₹4 LPA', fit: 0 },
  { role: 'Electrical Designer', company: 'Volt Devices', pkg: '₹6.8 LPA', fit: 0 },
];

export const ELIGIBILITY_RULES = ['CGPA ≥ 7.0', 'Branch: CSE, IT', 'No active backlogs', 'Batch 2023-27'];

export const ROUNDS = [
  { label: 'Applied', caption: 'Apply once.', detail: 'Application received · snapshot saved' },
  { label: 'Shortlisted', caption: 'Know exactly where you stand.', detail: 'Moved on by your department' },
  { label: 'Technical', caption: 'Never lose track of a round.', detail: 'Round scheduled · Fri 11:00' },
  { label: 'HR', caption: 'From application to offer.', detail: 'Final round' },
  { label: 'Selected', caption: 'Selected.', detail: 'Placement recorded' },
];

export const NOTIFICATIONS = [
  { title: 'New eligible drive available', meta: 'Stratus Systems · Cloud Engineer' },
  { title: 'Drive deadline tomorrow', meta: 'Bluepeak Analytics · closes 23:59' },
  { title: 'Shortlisted for Technical Round', meta: 'Northwind Labs · Software Engineer' },
  { title: 'HR interview scheduled', meta: 'Friday · 11:00' },
];

export const DEPARTMENT_BARS = [
  { dept: 'COMP', placed: 90 },
  { dept: 'IT', placed: 80 },
  { dept: 'EXTC', placed: 77 },
  { dept: 'CHEM', placed: 69 },
  { dept: 'MECH', placed: 65 },
  { dept: 'INSTRU', placed: 62 },
];

export interface LifecycleStage {
  title: string;
  who: string;
  /** The one thing this stage says. */
  message: string;
  /** The longer explanation under it. */
  body: string;
  /** Caption under the stage's illustration (`stage-art.tsx`). */
  visual: string;
}

/** The real drive lifecycle: Master Drive -> Department Drive -> recruitment. */
export const LIFECYCLE: LifecycleStage[] = [
  {
    title: 'Receive',
    who: 'Placement cell',
    message: 'The placement cell posts the drive once.',
    body: 'Company, role, package and dates are entered a single time, then assigned to the departments the drive is open to.',
    visual: 'Post drive · one entry for every department',
  },
  {
    title: 'Configure',
    who: 'Department',
    message: 'Each department sets its own form and logistics.',
    body: 'Venue, coordinator and reporting time, plus which profile fields the application form shows, pre-filled or editable.',
    visual: 'Department setup · logistics and the form',
  },
  {
    title: 'Eligibility',
    who: 'Department',
    message: 'One rule set finds the students who match.',
    body: 'CGPA, backlogs, branch and batch decide who sees the drive and who may apply, and each student is shown why.',
    visual: 'Rule set · who matches, and why not',
  },
  {
    title: 'Publish',
    who: 'Department',
    message: 'Only matching students receive the opportunity.',
    body: 'Publishing is checked on the server. Eligible students are notified, and the drive appears only for them.',
    visual: 'Published · only eligible students are told',
  },
  {
    title: 'Apply',
    who: 'Students',
    message: 'A student applies with a verified profile.',
    body: 'Institutional records are locked, the rest is filled from the profile, and what is submitted is saved as a final snapshot.',
    visual: 'Application · verified records, saved snapshot',
  },
  {
    title: 'Track',
    who: 'Department',
    message: 'The department moves applicants through the rounds.',
    body: 'Every applicant has a stage and a status, and each move is kept in the stage history.',
    visual: 'Rounds · applicants move stage by stage',
  },
  {
    title: 'Select',
    who: 'Department',
    message: 'The placement is recorded and the reports update.',
    body: 'A placed student only sees drives above their package threshold, and placement rates change across departments at once.',
    visual: 'Placement recorded · reports update',
  },
];

export const STUDENT_SIDE = ['Profile', 'Eligibility', 'Application', 'Rounds', 'Placement'];
export const CELL_SIDE = ['Roster', 'Drives', 'Eligibility rules', 'Applicants', 'Reports'];

/** The data that crosses between the two sides, in reading order. */
export const CONNECTIONS = [
  { from: 0, to: 2, label: 'Profile → eligibility check' },
  { from: 1, to: 1, label: 'Drive → eligible students' },
  { from: 2, to: 3, label: 'Application → placement cell' },
  { from: 3, to: 3, label: 'Round update → student' },
  { from: 4, to: 4, label: 'Placement → reports' },
];

export const ECOSYSTEM = {
  students: ['Verified profile', 'Eligible drives', 'Applications', 'Round updates', 'Placement'],
  cell: ['Student roster & import', 'Drives', 'Eligibility rules', 'Recruitment rounds', 'Reports & exports'],
};

export const CONVERGE = ['Profile', 'Drives', 'Apply', 'Rounds', 'Updates', 'Reports', 'Placement'];
