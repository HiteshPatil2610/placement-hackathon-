/**
 * Demo data for demo mode (lib/demo-mode.ts). Everything here is fictional:
 * the institute, the companies, the students and every number.
 *
 * Writes only to the demo database started by `scripts/demo/demo-db.mjs`
 * (it refuses any other DATABASE_URL), and only into an empty one — run
 * `npm run demo:reset` to start over.
 *
 * Records are created the way the app creates them: drive pipelines through
 * `ensureActivePipelineFrom`, eligibility through the one evaluator, and each
 * application's snapshot through `buildSubmissionSnapshot`, so every screen
 * reads data shaped exactly like real data.
 *
 *   DATABASE_URL=<demo url> DEMO_MODE=true npx tsx scripts/demo/seed-demo.ts
 */
import { Prisma, PrismaClient, type EligibilityRuleType, type EligibilityOperator } from "@prisma/client";
import { ensureActivePipelineFrom } from "@/features/recruitment/domain/persist-pipeline";
import { initialDepartmentPipeline } from "@/features/recruitment/domain/master-pipeline";
import { resolveDepartmentDriveWithRules } from "@/features/drives/domain/resolve-department-drive";
import { evaluateStudentForDrive } from "@/features/drives/queries/drive-eligibility";
import { buildSubmissionSnapshot } from "@/features/applications/utils/application-snapshot";
import { formatPackage } from "@/features/drives/utils/format-package";

const url = process.env.DATABASE_URL ?? "";
if (!/@localhost:5433\/campushire_demo/.test(url)) {
  console.error("Refusing to seed: DATABASE_URL is not the local demo database (localhost:5433/campushire_demo).");
  process.exit(1);
}

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Deterministic helpers
// ---------------------------------------------------------------------------
let seed = 20261130;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
const between = (min: number, max: number, digits = 2) => Number((min + rand() * (max - min)).toFixed(digits));
const NOW = new Date();
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

const FINAL_BATCH = NOW.getUTCMonth() >= 6 ? NOW.getUTCFullYear() + 1 : NOW.getUTCFullYear();

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
const INSTITUTE = "Sahyadri Institute of Technology (Demo)";

const DEPARTMENTS = [
  { code: "COMP", name: "Computer Engineering" },
  { code: "IT", name: "Information Technology" },
  { code: "EXTC", name: "Electronics and Telecommunication" },
  { code: "MECH", name: "Mechanical Engineering" },
];

const FIRST = ["Aarav", "Ananya", "Rohan", "Isha", "Kabir", "Meera", "Arjun", "Sneha", "Vihaan", "Priya", "Aditya", "Neha", "Siddharth", "Kavya", "Omkar", "Tanvi", "Yash", "Riya", "Harsh", "Pooja", "Nikhil", "Sakshi", "Varun", "Diya"];
const LAST = ["Kulkarni", "Deshpande", "Patil", "Joshi", "Shinde", "Iyer", "Nair", "Rao", "Gupta", "Mehta", "Pawar", "Chavan", "Sharma", "Bhosale", "Reddy", "Menon"];

const TECH_SKILLS = ["Java", "Python", "C++", "JavaScript", "TypeScript", "React", "Node.js", "SQL", "Spring Boot", "Machine Learning", "Docker", "AWS", "Data Structures", "Git", "Flutter"];
const SOFT_SKILLS = ["Communication", "Teamwork", "Leadership", "Problem Solving", "Time Management"];

const PROJECTS = [
  { title: "Campus Event Finder", description: "A web app that lists college events with filters and reminders.", tech: "React, Node.js, PostgreSQL" },
  { title: "Crop Disease Detector", description: "Image classifier that flags common leaf diseases from phone photos.", tech: "Python, TensorFlow, Flask" },
  { title: "Library Seat Booking", description: "Real-time seat booking for the central library with QR check-in.", tech: "Flutter, Firebase" },
  { title: "Expense Splitter", description: "Splits shared expenses between friends and settles balances.", tech: "TypeScript, Next.js, Prisma" },
  { title: "Smart Irrigation Controller", description: "Soil-moisture based irrigation with an ESP32 and a dashboard.", tech: "C++, ESP32, MQTT" },
  { title: "Resume Parser", description: "Extracts skills and education from PDF resumes into JSON.", tech: "Python, spaCy" },
];

type RuleSpec = { ruleType: EligibilityRuleType; operator: EligibilityOperator; numberValue?: number; listValue?: string[] };

interface DriveSpec {
  companyName: string;
  roleName: string;
  lpa: number;
  departments: string[];
  window: "open" | "upcoming" | "closed";
  minCGPA: number;
  maxBacklogs: number;
  extraRules?: RuleSpec[];
  rounds: string[];
  jd: string;
  requirements: string;
  skills: string[];
  venue: string;
  /** For closed drives: how far recruitment got. */
  outcome?: "selected" | "interviewing";
}

const DRIVES: DriveSpec[] = [
  {
    companyName: "Nimbus Cloud Systems", roleName: "Software Engineer Trainee", lpa: 12, departments: ["COMP", "IT"], window: "open",
    minCGPA: 7, maxBacklogs: 0, rounds: ["Aptitude Test", "Coding Round", "Technical Interview", "HR Interview"],
    jd: "Build and operate services on Nimbus's cloud platform alongside senior engineers. Six months of structured training, then a product team.",
    requirements: "Strong fundamentals in data structures, one object-oriented language, and basic SQL.",
    skills: ["Java", "Data Structures", "SQL"], venue: "Seminar Hall A",
  },
  {
    companyName: "Quantra Analytics", roleName: "Data Analyst", lpa: 8.5, departments: ["COMP", "IT", "EXTC"], window: "open",
    minCGPA: 6.5, maxBacklogs: 1, rounds: ["Online Assessment", "Case Study", "HR Interview"],
    jd: "Turn messy business data into dashboards and decisions for retail and logistics clients.",
    requirements: "Comfort with SQL and Excel; Python is a plus.",
    skills: ["SQL", "Python"], venue: "Computer Lab 3",
  },
  {
    companyName: "Vertex Robotics", roleName: "Embedded Systems Engineer", lpa: 9, departments: ["EXTC", "MECH", "COMP"], window: "open",
    minCGPA: 7.5, maxBacklogs: 0, extraRules: [{ ruleType: "TWELFTH_PERCENTAGE", operator: "GTE", numberValue: 70 }],
    rounds: ["Aptitude Test", "Technical Interview", "HR Interview"],
    jd: "Firmware and control software for warehouse robots.", requirements: "C/C++, microcontrollers, basic control theory.",
    skills: ["C++"], venue: "Electronics Lab",
  },
  {
    companyName: "BluePeak Fintech", roleName: "Full Stack Developer", lpa: 16, departments: ["COMP", "IT"], window: "open",
    minCGPA: 8, maxBacklogs: 0, extraRules: [{ ruleType: "SKILL", operator: "INCLUDES_ANY", listValue: ["React", "Node.js", "TypeScript"] }],
    rounds: ["Coding Round", "Technical Interview", "Managerial Interview", "HR Interview"],
    jd: "Ship features end to end on BluePeak's payments platform.", requirements: "A modern web stack and a project to show.",
    skills: ["React", "Node.js", "TypeScript"], venue: "Seminar Hall B",
  },
  {
    companyName: "Orion Mobility", roleName: "Graduate Engineer Trainee", lpa: 6.5, departments: ["MECH", "EXTC"], window: "upcoming",
    minCGPA: 6, maxBacklogs: 2, rounds: ["Aptitude Test", "Group Discussion", "Technical Interview", "HR Interview"],
    jd: "Rotational programme across design, manufacturing and quality for EV components.", requirements: "Mechanical or electronics fundamentals.",
    skills: [], venue: "Main Auditorium",
  },
  {
    companyName: "Helix Health Tech", roleName: "Associate Software Engineer", lpa: 7, departments: ["COMP", "IT"], window: "upcoming",
    minCGPA: 6.5, maxBacklogs: 1, rounds: ["Online Test", "Technical Interview", "HR Interview"],
    jd: "Build patient-facing apps for hospital networks.", requirements: "Any programming language; willingness to learn healthcare standards.",
    skills: ["JavaScript"], venue: "Seminar Hall A",
  },
  {
    companyName: "Kestrel Logistics", roleName: "Systems Engineer", lpa: 5.5, departments: ["COMP", "IT", "EXTC", "MECH"], window: "closed",
    minCGPA: 6, maxBacklogs: 2, rounds: ["Aptitude Test", "Technical Interview", "HR Interview"], outcome: "selected",
    jd: "Support and extend Kestrel's fleet-tracking systems.", requirements: "Basic programming and networking.",
    skills: [], venue: "Main Auditorium",
  },
  {
    companyName: "Sapphire Semiconductors", roleName: "Design Verification Engineer", lpa: 14, departments: ["EXTC", "COMP"], window: "closed",
    minCGPA: 7.5, maxBacklogs: 0, rounds: ["Written Test", "Technical Interview", "Managerial Interview", "HR Interview"], outcome: "interviewing",
    jd: "Verify complex SoC designs using UVM-based testbenches.", requirements: "Digital electronics, Verilog or SystemVerilog.",
    skills: ["C++"], venue: "VLSI Lab",
  },
];

// ---------------------------------------------------------------------------

/**
 * Extras that are safe to apply again and again: each row has a stable
 * dedupe key, so re-running only fills what is missing. Runs on every
 * `npm run demo`, so an existing demo database picks up new extras without
 * a reset.
 */
async function seedExtras() {
  const user = (clerkId: string) => prisma.user.findUnique({ where: { clerkId }, select: { id: true } });
  const drive = (companyName: string) => prisma.drive.findFirst({ where: { companyName }, select: { id: true, applicationDeadline: true } });
  const ago = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

  const student = await user("demo_student_comp_1");
  const admin = await user("demo_deptadmin_comp");
  const officer = await user("demo_superadmin_1");
  const bluepeak = await drive("BluePeak Fintech");
  const nimbus = await drive("Nimbus Cloud Systems");
  const kestrel = await drive("Kestrel Logistics");
  if (!student || !admin || !officer) return;

  type Note = {
    userId: string; key: string; type: string; title: string; message: string; hoursAgo: number;
    category: "DRIVE" | "APPLICATION" | "RECRUITMENT" | "ANNOUNCEMENT" | "SYSTEM";
    priority: "INFO" | "SUCCESS" | "ACTION_REQUIRED" | "WARNING" | "URGENT";
    actionUrl?: string; read?: boolean;
  };
  const notes: Note[] = [
    {
      userId: student.id, key: "demo:drive-bluepeak", type: "DRIVE_PUBLISHED", category: "DRIVE", priority: "ACTION_REQUIRED",
      title: "New drive: BluePeak Fintech — Full Stack Developer",
      message: `You are eligible. Applications close ${bluepeak?.applicationDeadline.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) ?? "soon"}.`,
      actionUrl: bluepeak ? `/student-dashboard/drives/${bluepeak.id}` : undefined, hoursAgo: 5,
    },
    {
      userId: student.id, key: "demo:applied-nimbus", type: "APPLICATION_SUBMITTED", category: "APPLICATION", priority: "SUCCESS",
      title: "Application submitted — Nimbus Cloud Systems",
      message: "Your application and the details you submitted are recorded. You can follow its stages under Applications.",
      actionUrl: nimbus ? `/student-dashboard/drives/${nimbus.id}` : undefined, hoursAgo: 30, read: true,
    },
    {
      userId: student.id, key: "demo:announcement-season", type: "ANNOUNCEMENT", category: "ANNOUNCEMENT", priority: "INFO",
      title: "Placement season 2026–27 is open",
      message: "Keep your profile and semester marks up to date: eligibility for every drive is checked against them.",
      actionUrl: "/student-dashboard/announcements", hoursAgo: 72, read: true,
    },
    {
      userId: student.id, key: "demo:skill-expiry", type: "SYSTEM", category: "SYSTEM", priority: "WARNING",
      title: "Preview: a verified skill is due for recheck",
      message: "One verified skill lapses in 18 days. Add fresh evidence to keep it verified.",
      actionUrl: "/student-dashboard/skill-evidence", hoursAgo: 12,
    },
    {
      userId: admin.id, key: "demo:review-quantra", type: "APPLICATIONS_WAITING", category: "RECRUITMENT", priority: "ACTION_REQUIRED",
      title: "Applications waiting — Quantra Analytics",
      message: "4 COMP applications are still at the first stage. Move them on or reject them.",
      actionUrl: "/admin-dashboard/drives", hoursAgo: 3,
    },
    {
      userId: admin.id, key: "demo:verification-queue", type: "SYSTEM", category: "SYSTEM", priority: "INFO",
      title: "Preview: 6 skill claims waiting for verification",
      message: "Students have linked evidence to skills. Review it in Skill Verification.",
      actionUrl: "/admin-dashboard/skill-verification", hoursAgo: 20,
    },
    {
      userId: officer.id, key: "demo:kestrel-offers", type: "PLACEMENTS_RECORDED", category: "RECRUITMENT", priority: "SUCCESS",
      title: "Offers recorded — Kestrel Logistics",
      message: "Departments recorded selections from the Kestrel Logistics drive.",
      actionUrl: kestrel ? "/super-admin-dashboard/placements" : undefined, hoursAgo: 40,
    },
    {
      userId: officer.id, key: "demo:fairness-review", type: "SYSTEM", category: "SYSTEM", priority: "WARNING",
      title: "Preview: fairness check opened a review",
      message: "Lateral-entry students' offer rate is below the review threshold at one stage. A person needs to look.",
      actionUrl: "/super-admin-dashboard/fairness", hoursAgo: 8,
    },
  ];

  let added = 0;
  for (const note of notes) {
    const exists = await prisma.notification.findUnique({ where: { userId_dedupeKey: { userId: note.userId, dedupeKey: note.key } } });
    if (exists) continue;
    await prisma.notification.create({
      data: {
        userId: note.userId, dedupeKey: note.key, type: note.type, category: note.category, priority: note.priority,
        title: note.title, message: note.message, actionUrl: note.actionUrl ?? null,
        isRead: note.read ?? false, readAt: note.read ? ago(note.hoursAgo - 1) : null, createdAt: ago(note.hoursAgo),
      },
    });
    added++;
  }
  console.log(`[seed-demo] Extras: ${added} notification${added === 1 ? "" : "s"} added.`);

  // Off-campus offers recorded by department admins (source MANUAL), so the
  // reports show more than one company and one package. Each goes to a
  // registered, opted-in student who holds no active placement yet; a
  // student who already has one is skipped, so re-runs add nothing.
  const offCampus: { code: string; index: number; company: string; role: string; lpa: string }[] = [
    { code: "COMP", index: 2, company: "Pixel Forge Studios", role: "Frontend Engineer", lpa: "11.00" },
    { code: "COMP", index: 4, company: "Greenfield Software", role: "Software Engineer", lpa: "9.50" },
    { code: "IT", index: 2, company: "DataWeave Solutions", role: "Data Engineer", lpa: "7.20" },
    { code: "IT", index: 3, company: "TechNova Labs", role: "Associate Engineer", lpa: "6.80" },
    { code: "EXTC", index: 3, company: "Sapphire Semiconductors", role: "Verification Intern-to-Hire", lpa: "14.00" },
    { code: "MECH", index: 2, company: "Orion Mobility", role: "Graduate Engineer Trainee", lpa: "6.50" },
  ];
  let placedNow = 0;
  for (const offer of offCampus) {
    const clerkId = `demo_student_${offer.code.toLowerCase()}_${offer.index}`;
    const student = await prisma.student.findFirst({
      where: { user: { clerkId }, isPending: false, optedIn: true },
      select: { id: true, department: { select: { code: true } }, placements: { where: { revokedAt: null }, select: { id: true } } },
    });
    if (!student || student.placements.length > 0) continue;
    const recorder = await user(`demo_deptadmin_${offer.code.toLowerCase()}`);
    await prisma.studentPlacement.create({
      data: {
        studentId: student.id,
        source: "MANUAL",
        companyName: offer.company,
        roleName: offer.role,
        packageOffered: new Prisma.Decimal(offer.lpa),
        packageDisplay: `₹${offer.lpa.replace(/\.?0+$/, "")} LPA`,
        placedAt: ago(24 * (5 + placedNow * 3)),
        recordedById: recorder?.id ?? null,
      },
    });
    placedNow++;
  }
  console.log(`[seed-demo] Extras: ${placedNow} off-campus offer${placedNow === 1 ? "" : "s"} added.`);
}

async function main() {
  if (await prisma.user.findFirst({ where: { clerkId: { startsWith: "demo_" } } })) {
    console.log("[seed-demo] Demo data already present (`npm run demo:reset` starts over). Checking extras…");
    await seedExtras();
    return;
  }

  await prisma.institutionSettings.upsert({
    where: { id: "institution" },
    create: { id: "institution", institutionName: INSTITUTE, defaultMinCGPA: 6, defaultMaxBacklogs: 1 },
    update: { institutionName: INSTITUTE },
  });

  const departments = new Map<string, { id: string; code: string; name: string }>();
  for (const d of DEPARTMENTS) {
    const created = await prisma.department.upsert({ where: { code: d.code }, create: { ...d, isActive: true }, update: {} });
    departments.set(d.code, created);
  }

  // Staff accounts.
  const superAdmin = await prisma.user.create({
    data: { clerkId: "demo_superadmin_1", email: "placement.officer@demo.campushire.test", name: "Dr. Shalini Rao", role: "SUPER_ADMIN" },
  });
  const deptAdmins = new Map<string, string>();
  for (const [code, name] of [["COMP", "Prof. Anil Kulkarni"], ["IT", "Prof. Sunita Joshi"], ["EXTC", "Prof. Ramesh Iyer"], ["MECH", "Prof. Vikram Patil"]] as const) {
    const user = await prisma.user.create({
      data: { clerkId: `demo_deptadmin_${code.toLowerCase()}`, email: `${code.toLowerCase()}.tpo@demo.campushire.test`, name, role: "DEPT_ADMIN" },
    });
    await prisma.departmentAdmin.create({ data: { userId: user.id, departmentId: departments.get(code)!.id, firstSeenAt: NOW } });
    deptAdmins.set(code, user.id);
  }

  // The skill catalogue.
  const skillIds = new Map<string, string>();
  for (const [name, skillType] of [...TECH_SKILLS.map((n) => [n, "TECHNICAL"] as const), ...SOFT_SKILLS.map((n) => [n, "SOFT"] as const)]) {
    const skill = await prisma.skill.create({
      data: { name, normalizedName: name.toLowerCase().replace(/\s+/g, " ").trim(), skillType, status: "APPROVED", approvedById: superAdmin.id, approvedAt: NOW },
    });
    skillIds.set(name, skill.id);
  }

  // Students: 12 in COMP, 8 in IT, 6 in EXTC, 4 in MECH.
  const studentPlan: [string, number][] = [["COMP", 12], ["IT", 8], ["EXTC", 6], ["MECH", 4]];
  const students: { id: string; userId: string; code: string; name: string }[] = [];
  let n = 0;
  for (const [code, count] of studentPlan) {
    for (let i = 0; i < count; i++, n++) {
      const name = `${FIRST[n % FIRST.length]} ${LAST[(n * 7) % LAST.length]}`;
      const slug = name.toLowerCase().replace(/\s+/g, ".");
      // The first student of each department is a well-rounded "featured" one;
      // a few others carry the cases the demo should show.
      const featured = i === 0;
      const diploma = !featured && i % 5 === 3;
      const cgpa = featured ? 8.7 : between(5.6, 9.4);
      const backlogs = featured ? 0 : rand() < 0.18 ? 1 + Math.floor(rand() * 2) : 0;
      const optedIn = !(i === count - 1 && code === "COMP");
      const verified = featured || rand() < 0.5;
      const marksThrough = featured ? 6 : rand() < 0.12 ? 5 : 6;

      const user = await prisma.user.create({
        data: { clerkId: `demo_student_${code.toLowerCase()}_${i + 1}`, email: `${slug}@demo.campushire.test`, name, role: "STUDENT" },
      });
      const student = await prisma.student.create({
        data: {
          userId: user.id,
          departmentId: departments.get(code)!.id,
          name,
          email: user.email,
          misNumber: `MIS${FINAL_BATCH}${code}${String(i + 1).padStart(3, "0")}`,
          rollNumber: `${code}${String(i + 1).padStart(3, "0")}`,
          prnNumber: `72${String(1000000 + n * 137).slice(0, 7)}${String.fromCharCode(65 + (n % 26))}`,
          phoneNumber: `+91 98${String(20000000 + n * 7919).slice(0, 8)}`,
          isPending: false,
          linkedinUrl: featured ? `https://www.linkedin.com/in/${slug.replace(".", "-")}-demo` : null,
          githubUrl: featured ? `https://github.com/${slug.replace(".", "")}-demo` : null,
          gender: n % 2 === 0 ? "Male" : "Female",
          expectedPassoutYear: FINAL_BATCH,
          entryType: diploma ? "DIPLOMA" : "REGULAR",
          optedIn,
        },
      });

      const academic = {
        tenthPercentage: between(72, 96, 1),
        tenthBoard: pick(["CBSE", "SSC Maharashtra", "ICSE"]),
        tenthYear: FINAL_BATCH - 6 - (diploma ? 0 : 0),
        twelfthPercentage: diploma ? null : between(65, 94, 1),
        twelfthBoard: diploma ? null : pick(["HSC Maharashtra", "CBSE"]),
        twelfthYear: diploma ? null : FINAL_BATCH - 4,
        diplomaPercentage: diploma ? between(70, 90, 1) : null,
        diplomaBoard: diploma ? "MSBTE" : null,
        diplomaYear: diploma ? FINAL_BATCH - 3 : null,
        currentCGPA: cgpa,
        currentSemester: 7,
        activeBacklogs: backlogs,
        pastBacklogCount: backlogs > 0 ? backlogs : rand() < 0.15 ? 1 : 0,
      };
      await prisma.studentAcademic.create({
        data: {
          studentId: student.id,
          ...academic,
          ...(verified
            ? {
                verificationStatus: "VERIFIED",
                dataSource: "ADMIN_ATTESTATION",
                verifiedVersion: 1,
                verifiedAt: days(-20),
                verifiedById: deptAdmins.get(code),
                verifiedAcademicValues: academic,
              }
            : {}),
        },
      });
      const firstSem = diploma ? 3 : 1;
      for (let semester = firstSem; semester <= marksThrough; semester++) {
        await prisma.semesterMark.create({
          data: { studentId: student.id, semester, sgpa: Math.min(10, Number((cgpa + between(-0.6, 0.6)).toFixed(2))), isVerified: verified },
        });
      }

      const tech = featured
        ? code === "MECH" ? ["C++", "Python", "Machine Learning"] : ["Java", "Python", "React", "Node.js", "SQL", "Data Structures"]
        : Array.from(new Set([pick(TECH_SKILLS), pick(TECH_SKILLS), pick(TECH_SKILLS)]));
      const soft = Array.from(new Set([pick(SOFT_SKILLS), pick(SOFT_SKILLS)]));
      for (const skillName of tech) {
        await prisma.studentSkill.create({ data: { studentId: student.id, skillId: skillIds.get(skillName), skillName, skillType: "TECHNICAL" } });
      }
      for (const skillName of soft) {
        await prisma.studentSkill.create({ data: { studentId: student.id, skillId: skillIds.get(skillName), skillName, skillType: "SOFT" } });
      }

      for (const project of featured ? PROJECTS.slice(0, 3) : [pick(PROJECTS)]) {
        await prisma.studentProject.create({
          data: {
            studentId: student.id,
            title: project.title,
            description: project.description,
            technologiesUsed: project.tech,
            projectUrl: featured ? `https://github.com/${slug.replace(".", "")}-demo/${project.title.toLowerCase().replace(/\s+/g, "-")}` : null,
            startDate: days(-400),
            endDate: days(-300),
          },
        });
      }
      if (featured || rand() < 0.35) {
        await prisma.studentExperience.create({
          data: {
            studentId: student.id,
            companyName: pick(["TechNova Labs", "Greenfield Software", "Pixel Forge Studios", "DataWeave Solutions"]),
            role: code === "MECH" ? "Design Intern" : "Software Development Intern",
            description: "Worked on internal tools, wrote tests and presented the work to the team.",
            startDate: days(-180),
            endDate: days(-120),
          },
        });
      }
      if (featured) {
        await prisma.studentCertification.create({
          data: { studentId: student.id, certificationName: "Cloud Fundamentals", issuingOrganization: "Demo Cloud Academy", issueDate: days(-210) },
        });
        await prisma.studentPreferences.create({
          data: {
            studentId: student.id,
            preferredRoles: JSON.stringify(["Software Engineer", "Data Analyst"]),
            preferredLocations: JSON.stringify(["Pune", "Bengaluru"]),
            preferredCompanyTypes: JSON.stringify(["Product", "Fintech"]),
          },
        });
      }

      students.push({ id: student.id, userId: user.id, code, name });
    }
  }

  // Drives, each a central drive assigned and published to its departments.
  let applicationCount = 0;
  let placementCount = 0;
  for (const spec of DRIVES) {
    const start = spec.window === "upcoming" ? days(5) : spec.window === "open" ? days(-6) : days(-40);
    const deadline = spec.window === "upcoming" ? days(15) : spec.window === "open" ? days(8) : days(-25);
    const rules: RuleSpec[] = [
      { ruleType: "BATCH_YEAR", operator: "IN", listValue: [String(FINAL_BATCH)] },
      { ruleType: "CGPA", operator: "GTE", numberValue: spec.minCGPA },
      { ruleType: "ACTIVE_BACKLOGS", operator: "LTE", numberValue: spec.maxBacklogs },
      ...(spec.extraRules ?? []),
    ];

    const drive = await prisma.drive.create({
      data: {
        isCentralDrive: true,
        createdByUserId: superAdmin.id,
        companyName: spec.companyName,
        roleName: spec.roleName,
        jobDescriptionText: spec.jd,
        requirements: spec.requirements,
        skills: JSON.stringify(spec.skills),
        packageOffered: new Prisma.Decimal(spec.lpa),
        packageDisplay: `₹${spec.lpa} LPA`,
        selectionRounds: JSON.stringify(spec.rounds),
        applicationStartDate: start,
        applicationDeadline: deadline,
        nextStageDate: new Date(deadline.getTime() + 3 * 86_400_000),
        applyMethod: "IN_APP",
        minCGPA: spec.minCGPA,
        maxActiveBacklogs: spec.maxBacklogs,
        venue: spec.venue,
        reportingTime: "09:30",
        contactPerson: "Training & Placement Cell",
        coordinatorEmail: "placements@demo.campushire.test",
        lifecycleStatus: "PUBLISHED",
        eligibilityRules: {
          create: rules.map((rule) => ({ ruleType: rule.ruleType, operator: rule.operator, numberValue: rule.numberValue ?? null, listValue: rule.listValue ?? [] })),
        },
        eligibleDepartmentLinks: {
          create: spec.departments.map((code) => ({ departmentId: departments.get(code)!.id })),
        },
      },
      include: { eligibilityRules: true, eligibleDepartmentLinks: { select: { departmentId: true } } },
    });

    for (const code of spec.departments) {
      const department = departments.get(code)!;
      const adminId = deptAdmins.get(code)!;
      const instance = await prisma.driveDepartmentConfig.create({
        data: {
          driveId: drive.id,
          departmentId: department.id,
          status: "PUBLISHED",
          publishedAt: new Date(start.getTime() - 86_400_000),
          publishedByUserId: adminId,
          lockedAt: spec.window === "closed" ? deadline : null,
          coordinatorName: code === "COMP" ? "Prof. Anil Kulkarni" : null,
        },
        include: { eligibilityRules: true },
      });

      const pipeline = await prisma.$transaction((tx) =>
        ensureActivePipelineFrom(tx, instance.id, initialDepartmentPipeline(drive, instance), adminId)
      );
      const stages = [...pipeline.stages].sort((a, b) => a.sortOrder - b.sortOrder);
      const entry = stages.find((stage) => stage.stageType === "APPLICATION")!;
      const offer = stages.find((stage) => stage.stageType === "OFFER") ?? stages[stages.length - 1];
      const middle = stages.filter((stage) => stage.stageType !== "APPLICATION" && stage.stageType !== "OFFER");

      if (spec.window === "upcoming") continue;

      const resolved = resolveDepartmentDriveWithRules(drive, instance);
      const pool = students.filter((s) => s.code === code);
      for (const [index, s] of pool.entries()) {
        const full = await prisma.student.findUniqueOrThrow({
          where: { id: s.id },
          include: {
            academic: true,
            department: { select: { code: true } },
            skills: { select: { skillName: true } },
            placements: { select: { revokedAt: true } },
            semesterMarks: { select: { semester: true } },
          },
        });
        const appliedAt = new Date(start.getTime() + (index + 1) * 3_600_000 * 7);
        const evaluation = evaluateStudentForDrive(full, resolved, { now: appliedAt });
        // Open drives: about two in three eligible students have applied.
        if (!evaluation.eligible || (spec.window === "open" && index % 3 === 2)) continue;

        // Where this application stands now.
        let status: "IN_PROGRESS" | "SELECTED" | "REJECTED" = "IN_PROGRESS";
        let stage = entry;
        if (spec.window === "closed") {
          const roll = (index * 37 + spec.lpa * 10) % 10;
          if (spec.outcome === "selected" && roll < 3 && full.placements.length === 0) {
            status = "SELECTED";
            stage = offer;
          } else if (roll < 6) {
            status = "REJECTED";
            stage = middle[Math.min(middle.length - 1, roll % Math.max(1, middle.length))] ?? entry;
          } else {
            stage = middle[Math.min(middle.length - 1, 1)] ?? entry;
          }
        } else if (index % 4 === 1 && middle.length) {
          stage = middle[0];
        }

        const snapshot = buildSubmissionSnapshot({
          capturedAt: appliedAt,
          student: {
            id: full.id,
            rollNumber: full.rollNumber,
            departmentId: full.departmentId,
            departmentCode: full.department.code,
            expectedPassoutYear: full.expectedPassoutYear,
            entryType: full.entryType,
          },
          academic: full.academic!,
          skills: full.skills.map((skill) => skill.skillName),
          placement: { activePlacementCount: 0 },
          eligibility: { rules: resolved.eligibilityRules, evaluation },
          form: { fields: [], origin: "MASTER" },
          displayedValues: {},
          submittedDetails: {},
          consent: { acceptedAt: appliedAt, declarationVersion: "demo-1" },
          drive: {
            masterDriveId: drive.id,
            masterUpdatedAt: drive.updatedAt,
            departmentDrive: {
              id: instance.id,
              departmentId: department.id,
              status: "PUBLISHED",
              publishedAt: instance.publishedAt,
              lockedAt: instance.lockedAt,
              updatedAt: instance.updatedAt,
            },
            content: {
              companyName: drive.companyName,
              roleName: drive.roleName,
              packageDisplay: drive.packageDisplay,
              packageOffered: formatPackage(drive),
              nextStageDate: drive.nextStageDate,
              applicationDeadline: drive.applicationDeadline,
              applyMethod: drive.applyMethod,
              jobDescriptionText: drive.jobDescriptionText,
              jobDescriptionUrl: null,
              requirements: drive.requirements,
              skills: drive.skills,
              selectionRounds: drive.selectionRounds,
            },
          },
        });

        const application = await prisma.driveApplication.create({
          data: {
            studentId: full.id,
            driveId: drive.id,
            appliedAt,
            stage: "APPLIED",
            status,
            currentStageId: stage.id,
            snapshotCgpa: full.academic!.currentCGPA,
            snapshotBacklogs: full.academic!.activeBacklogs,
            submittedDetails: "{}",
            consentAcceptedAt: appliedAt,
            stageUpdatedAt: stage.id === entry.id ? null : new Date(appliedAt.getTime() + 5 * 86_400_000),
            stageUpdatedById: stage.id === entry.id ? null : adminId,
            snapshot: {
              create: {
                origin: "SUBMISSION",
                schemaVersion: snapshot.schemaVersion,
                capturedAt: appliedAt,
                formHash: snapshot.formHash,
                eligibilityHash: snapshot.eligibilityHash,
                driveContentHash: snapshot.driveContentHash,
                payload: snapshot.payload,
              },
            },
          },
        });
        applicationCount++;

        await prisma.applicationStageEvent.create({
          data: {
            applicationId: application.id, pipelineVersionId: pipeline.id, fromStageId: null, toStageId: entry.id,
            fromStatus: null, toStatus: "IN_PROGRESS", actorId: s.userId, note: "Applied", createdAt: appliedAt,
          },
        });
        if (stage.id !== entry.id) {
          await prisma.applicationStageEvent.create({
            data: {
              applicationId: application.id, pipelineVersionId: pipeline.id, fromStageId: entry.id, toStageId: stage.id,
              fromStatus: "IN_PROGRESS", toStatus: status, actorId: adminId,
              note: status === "SELECTED" ? "Offer made" : status === "REJECTED" ? "Not shortlisted" : "Moved forward",
              createdAt: new Date(appliedAt.getTime() + 5 * 86_400_000),
            },
          });
        }
        if (status === "SELECTED") {
          await prisma.studentPlacement.create({
            data: {
              studentId: full.id, source: "APPLICATION", applicationId: application.id, driveId: drive.id,
              companyName: drive.companyName, roleName: drive.roleName, packageOffered: drive.packageOffered,
              packageDisplay: drive.packageDisplay, placedAt: days(-12), recordedById: adminId,
            },
          });
          placementCount++;
        }
      }
    }
  }

  // An announcement from the placement office.
  await prisma.announcement.create({
    data: {
      title: "Placement season 2026–27 is open",
      content: "Keep your profile and semester marks up to date: eligibility for every drive is checked against them. Verified academic records speed up final selection.",
      authorId: superAdmin.id,
      status: "PUBLISHED",
      publishAt: days(-3),
      publishedAt: days(-3),
    },
  }).catch((error) => console.warn("[seed-demo] Announcement skipped:", (error as Error).message.split("\n")[0]));

  console.log(
    `[seed-demo] Done: ${students.length} students, ${DRIVES.length} drives, ${applicationCount} applications, ${placementCount} placements.`
  );
  await seedExtras();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
