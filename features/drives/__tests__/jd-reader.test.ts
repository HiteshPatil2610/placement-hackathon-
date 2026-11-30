import { describe, expect, it } from "vitest";
import { readJobDescription, type JdField, type JdReading, type JdSuggestion } from "../domain/jd-reader";

const DEPARTMENTS = [
  { id: "d-comp", code: "COMP", name: "Computer Engineering" },
  { id: "d-it", code: "IT", name: "Information Technology" },
  { id: "d-extc", code: "EXTC", name: "Electronics & Telecommunication" },
  { id: "d-mech", code: "MECH", name: "Mechanical Engineering" },
];
const TODAY = new Date("2026-11-30T00:00:00Z");
const read = (text: string, knownSkills: string[] = []) =>
  readJobDescription(text, { departments: DEPARTMENTS, knownSkills, today: TODAY });

function field<F extends JdField>(reading: JdReading, name: F) {
  return reading.suggestions.find((suggestion) => suggestion.field === name) as Extract<JdSuggestion, { field: F }> | undefined;
}

const NIMBUS_JD = `
Company Name: Nimbus Cloud Systems
Job Title: Software Engineer Trainee
Job Location: Pune / Bengaluru

About the role
You will build cloud services in Java and Spring Boot, with REST APIs on AWS.
Good knowledge of Data Structures, OOPS concepts, SQL and Git is expected. Exposure to React or Node.js is a plus.

Eligibility Criteria
• B.E./B.Tech in Computer Engineering, IT and E&TC.
• 2027 passouts only.
• Minimum 7.0 CGPA (or 70% in graduation).
• No active backlogs at the time of joining.
• 60% throughout in 10th and 12th.

Compensation
CTC: 12 LPA (fixed) + joining bonus.
Service agreement of 18 months.

Selection Process
1. Online Assessment (aptitude + coding)
2. Technical Interview (2 rounds)
3. HR Interview
`;

describe("readJobDescription — a full JD", () => {
  const reading = read(NIMBUS_JD, ["Java", "Spring Boot", "SQL", "Git", "Data Structures"]);

  it("reads the company and role from their labels", () => {
    expect(field(reading, "companyName")?.value).toBe("Nimbus Cloud Systems");
    expect(field(reading, "roleName")?.value).toBe("Software Engineer Trainee");
  });

  it("reads skills in the order the JD mentions them, in the college's spelling", () => {
    expect(field(reading, "skills")?.value).toEqual([
      "Java",
      "Spring Boot",
      "REST APIs",
      "AWS",
      "Data Structures",
      "OOP",
      "SQL",
      "Git",
      "React",
      "Node.js",
    ]);
    expect(field(reading, "skills")?.note).toMatch(/Not yet in your college's skill list: REST APIs, AWS, OOP, React, Node\.js/);
    expect(field(reading, "skills")?.source).toMatch(/cloud services in Java/);
  });

  it("reads the eligibility numbers with the sentence each came from", () => {
    expect(field(reading, "minCGPA")).toMatchObject({ value: 7, source: "Minimum 7.0 CGPA (or 70% in graduation)." });
    expect(field(reading, "maxActiveBacklogs")?.value).toBe(0);
    expect(field(reading, "batchYears")?.value).toEqual([2027]);
  });

  it("maps branch names to the college's departments", () => {
    expect(field(reading, "departments")?.value).toEqual({ all: false, ids: ["d-comp", "d-it", "d-extc"], codes: ["COMP", "IT", "EXTC"] });
  });

  it("reads the package in LPA", () => {
    expect(field(reading, "package")?.value).toEqual({ lpa: 12, display: null });
  });

  it("reads the selection rounds in order", () => {
    // "(aptitude + coding)" describes the online assessment, not a separate round.
    expect(field(reading, "rounds")?.value.map((round) => round.name)).toEqual(["Aptitude Test", "Technical Interview", "HR Interview"]);
    expect(field(reading, "rounds")?.value[0].stageType).toBe("APTITUDE");
  });

  it("collects what no field checks into Requirements, and says so", () => {
    const notes = field(reading, "requirements")?.value ?? [];
    expect(notes).toContain("Location: Pune / Bengaluru");
    expect(notes).toContain("60% throughout in 10th and 12th.");
    expect(notes.some((note) => /Service agreement of 18 months/.test(note))).toBe(true);
    expect(reading.notices.some((notice) => /60%/.test(notice))).toBe(true);
  });

  it("offers the JD text itself for the Job Description field", () => {
    expect(field(reading, "jobDescriptionText")?.value).toMatch(/^Company Name: Nimbus Cloud Systems/);
  });
});

describe("readJobDescription — each rule", () => {
  it("gives nothing for empty or tiny text", () => {
    expect(read("").suggestions).toEqual([]);
    expect(read("Java").suggestions).toEqual([]);
  });

  it("reads CGPA written several ways, and ignores percentages and class names", () => {
    expect(field(read("Candidates must have a CGPA of 6.5 and above."), "minCGPA")?.value).toBe(6.5);
    expect(field(read("Eligibility: 7.5/10 CGPA in B.E. with no gaps."), "minCGPA")?.value).toBe(7.5);
    expect(field(read("Minimum CGPA ≥ 8 for all branches of engineering."), "minCGPA")?.value).toBe(8);
    expect(field(read("Minimum 60% or 6.5 CGPA in the 10th standard onwards."), "minCGPA")?.value).toBe(6.5);
    expect(field(read("We need 65% aggregate marks in graduation for this role."), "minCGPA")).toBeUndefined();
  });

  it("reads backlogs: none, a maximum, and a note for backlog history", () => {
    expect(field(read("Students with zero backlogs are eligible to apply."), "maxActiveBacklogs")?.value).toBe(0);
    expect(field(read("Maximum 2 active backlogs are allowed for this drive."), "maxActiveBacklogs")?.value).toBe(2);
    expect(field(read("Backlogs: None. Apply before the deadline please."), "maxActiveBacklogs")?.value).toBe(0);
    const history = field(read("No active backlogs and no history of backlogs in any semester."), "maxActiveBacklogs");
    expect(history?.value).toBe(0);
    expect(history?.note).toMatch(/history/);
  });

  it("reads batches, including a 2023-27 style batch and several years", () => {
    expect(field(read("Open to the 2023-27 batch of engineering students."), "batchYears")?.value).toEqual([2027]);
    expect(field(read("Year of passing: 2026 and 2027 graduates welcome."), "batchYears")?.value).toEqual([2026, 2027]);
    expect(field(read("Company founded in 2005; hiring 2027 batch freshers."), "batchYears")?.value).toEqual([2027]);
  });

  it("reads 'all branches' as every department", () => {
    expect(field(read("Open to students from all branches of B.E./B.Tech."), "departments")?.value).toEqual({ all: true });
  });

  it("does not read the word 'it' or an IT company as a branch", () => {
    expect(field(read("We are an IT services company. You will love it here, apply now."), "departments")).toBeUndefined();
  });

  it("reads packages as LPA, rupees per annum, and ranges (lower figure)", () => {
    expect(field(read("Package offered: 6.5 LPA for freshers joining us."), "package")?.value).toEqual({ lpa: 6.5, display: null });
    expect(field(read("CTC of Rs. 8,50,000 per annum for selected students."), "package")?.value).toEqual({ lpa: 8.5, display: null });
    const range = field(read("Salary: 6-8 LPA depending on interview performance."), "package");
    expect(range?.value).toEqual({ lpa: 6, display: "6–8 LPA" });
    expect(range?.note).toMatch(/lower figure/);
  });

  it("does not take a monthly stipend as the package, and says why", () => {
    const reading = read("Internship stipend: ₹25,000 per month for six months.");
    expect(field(reading, "package")).toBeUndefined();
    expect(reading.notices[0]).toMatch(/monthly amount/);
  });

  it("does not read a time like 2 pm as a monthly amount", () => {
    expect(field(read("Report by 2 pm. CTC: ₹ 6,00,000 p.a. for the role."), "package")?.value).toEqual({ lpa: 6, display: null });
  });

  it("matches short skill names only in a list, not stray capitals", () => {
    expect(field(read("Strong in C, C++ and Python programming for systems work."), "skills")?.value).toEqual(["C", "C++", "Python"]);
    expect(field(read("Plan C is to go home. Section R covers rules for the visit."), "skills")).toBeUndefined();
  });

  it("does not read ordinary words as skills", () => {
    const reading = read("You should excel in teamwork, react quickly to change and express ideas well in the spring season.");
    expect(field(reading, "skills")?.value).toEqual(["Teamwork"]);
  });

  it("adds the college's own approved skills the built-in list lacks", () => {
    expect(field(read("Experience with Figma and Java is preferred for this role.", ["Figma"]), "skills")?.value).toEqual(["Figma", "Java"]);
  });

  it("drops list markers from the quoted source", () => {
    const reading = read("Eligibility:\n- CGPA of 7.5 and above\n2) No active backlogs");
    expect(field(reading, "minCGPA")?.source).toBe("CGPA of 7.5 and above");
    expect(field(reading, "maxActiveBacklogs")?.source).toBe("No active backlogs");
  });

  it("reads Spark as Apache Spark, not a vague Big Data", () => {
    expect(field(read("Hands-on with Spark and Hadoop for pipelines."), "skills")?.value).toEqual(["Apache Spark", "Big Data"]);
  });

  it("does not take 'Post-graduates may apply' as a role", () => {
    expect(field(read("Post-graduates may apply too.\nWe hire every year."), "roleName")).toBeUndefined();
  });

  it("keeps only the first 5,000 characters of a long JD for the text field, and says so", () => {
    const suggestion = field(read(`Java developer role. ${"x".repeat(6000)}`), "jobDescriptionText");
    expect(suggestion?.value.length).toBe(5000);
    expect(suggestion?.note).toMatch(/first 5,000/);
  });
});
