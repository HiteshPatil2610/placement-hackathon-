import { describe, it, expect } from "vitest";
import { buildResume, formatPeriod, type ResumeSource } from "../domain/build-resume";

/**
 * The profile resume (roadmap 1.2). Values must match the profile, empty
 * optional sections must disappear, a record the student does not have is
 * never printed as zero, and an unsafe link never reaches the page.
 */

const source = (over: Partial<ResumeSource> = {}): ResumeSource => ({
  institutionName: "Example Institute of Technology",
  student: {
    name: "  Asha Rao ",
    email: "asha@college.edu",
    personalEmail: null,
    phoneNumber: "+91 98765 43210",
    linkedinUrl: "https://linkedin.com/in/asha",
    githubUrl: "javascript:alert(1)",
    portfolioUrl: "",
    expectedPassoutYear: 2027,
    entryType: "REGULAR",
    department: { name: "Computer Engineering" },
  },
  academic: {
    currentCGPA: 8.456,
    tenthPercentage: 91.4,
    tenthBoard: "CBSE",
    tenthYear: 2021,
    twelfthPercentage: 88,
    twelfthBoard: "HSC",
    twelfthYear: 2023,
    diplomaPercentage: null,
    diplomaBoard: null,
    diplomaYear: null,
  },
  skills: [
    { skillName: "Java", skillType: "TECHNICAL" },
    { skillName: "java ", skillType: "TECHNICAL" },
    { skillName: "React", skillType: "TECHNICAL" },
    { skillName: "Teamwork", skillType: "SOFT" },
  ],
  projects: [],
  experiences: [],
  certifications: [],
  ...over,
});

describe("buildResume", () => {
  it("uses the profile's values, trimmed", () => {
    const resume = buildResume(source());
    expect(resume.name).toBe("Asha Rao");
    expect(resume.contact).toEqual(["asha@college.edu", "+91 98765 43210"]);
    expect(resume.education[0]).toEqual({
      title: "Computer Engineering",
      institution: "Example Institute of Technology",
      period: "Batch 2023-27",
      score: "CGPA 8.46",
    });
  });

  it("keeps only http(s) links — a javascript: or blank URL is dropped", () => {
    expect(buildResume(source()).links).toEqual([{ label: "LinkedIn", url: "https://linkedin.com/in/asha" }]);
  });

  it("de-duplicates skills case-insensitively and splits technical from soft", () => {
    const resume = buildResume(source());
    expect(resume.technicalSkills).toEqual(["Java", "React"]);
    expect(resume.softSkills).toEqual(["Teamwork"]);
  });

  it("lists class XII for a regular student and never a diploma", () => {
    const titles = buildResume(source()).education.map((e) => e.title);
    expect(titles).toEqual(["Computer Engineering", "Class XII", "Class X"]);
  });

  it("lists the diploma for a lateral-entry student and never a 0% class XII", () => {
    const resume = buildResume(
      source({
        student: { ...source().student, entryType: "DIPLOMA" },
        academic: { ...source().academic!, twelfthPercentage: null, diplomaPercentage: 79.5, diplomaBoard: "MSBTE", diplomaYear: 2024 },
      })
    );
    expect(resume.education.map((e) => e.title)).toEqual(["Computer Engineering", "Diploma", "Class X"]);
    expect(resume.education[1].score).toBe("79.50%");
  });

  it("omits the CGPA, batch and school rows when they are not on record", () => {
    const resume = buildResume(
      source({ academic: null, student: { ...source().student, expectedPassoutYear: null } })
    );
    expect(resume.education).toEqual([
      { title: "Computer Engineering", institution: "Example Institute of Technology", period: null, score: null },
    ]);
  });

  it("returns empty optional sections, which the template then omits", () => {
    const resume = buildResume(source({ skills: [] }));
    expect(resume.projects).toEqual([]);
    expect(resume.experience).toEqual([]);
    expect(resume.certifications).toEqual([]);
    expect(resume.technicalSkills).toEqual([]);
  });

  it("formats projects, experience and certifications, keeping special characters as text", () => {
    const resume = buildResume(
      source({
        projects: [
          {
            title: "Compiler <script>",
            description: "A toy compiler & VM",
            technologiesUsed: "Rust, LLVM",
            projectUrl: "https://github.com/asha/compiler",
            startDate: new Date("2025-01-10T00:00:00Z"),
            endDate: new Date("2025-04-02T00:00:00Z"),
          },
        ],
        experiences: [
          {
            companyName: "Acme",
            role: "Intern",
            description: "Built dashboards",
            startDate: new Date("2025-06-01T00:00:00Z"),
            endDate: null,
          },
        ],
        certifications: [
          {
            certificationName: "AWS Cloud Practitioner",
            issuingOrganization: "Amazon",
            issueDate: new Date("2024-11-15T00:00:00Z"),
            credentialUrl: "data:text/html,boom",
          },
        ],
      })
    );
    expect(resume.projects[0]).toMatchObject({
      title: "Compiler <script>",
      subtitle: "Rust, LLVM",
      url: "https://github.com/asha/compiler",
    });
    expect(resume.projects[0].period).toMatch(/Jan 2025 – Apr 2025/);
    expect(resume.experience[0]).toMatchObject({ title: "Intern", subtitle: "Acme" });
    expect(resume.experience[0].period).toMatch(/– Present$/);
    expect(resume.certifications[0].url).toBeNull();
  });

  it("handles a very long name without altering it", () => {
    const long = "Venkata Subramanya Lakshmi Narasimha Swamy Ramachandran Iyer";
    expect(buildResume(source({ student: { ...source().student, name: long } })).name).toBe(long);
  });
});

describe("formatPeriod", () => {
  it("covers open-ended, single-month and missing ranges", () => {
    expect(formatPeriod(null, null)).toBeNull();
    const june = new Date("2025-06-15T00:00:00Z");
    expect(formatPeriod(june, june)).toBe(formatPeriod(june, june)!.split(" – ")[0]);
    expect(formatPeriod(june, null)).toMatch(/Present$/);
  });
});
