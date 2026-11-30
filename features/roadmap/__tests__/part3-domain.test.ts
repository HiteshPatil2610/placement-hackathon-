import { describe, it, expect } from "vitest";
import { buildTaxonomyIndex, mapToTaxonomy, normalizeSkillName, type TaxonomyEntry } from "../domain/skill-taxonomy";
import { computeSkillGaps } from "../domain/skill-gap";
import { drawQuestions, scoreAttempt, type QuestionSetVersion } from "../domain/mock-assessment";
import { disparityCheck, groupRates, wilsonInterval } from "../domain/cohort-stats";
import { resolveRecipients, type CompanyContact } from "../domain/outreach-recipients";
import { searchCandidates, type CandidateRecord } from "../domain/recruiter-search";

/** The rules behind the Part 3 previews — real, pure, and ready for the full build. */

describe("skill taxonomy (3.2, 3.6)", () => {
  const entries: TaxonomyEntry[] = [
    { id: "react", name: "React", category: "Web", aliases: ["ReactJS", "React.js"] },
    { id: "js", name: "JavaScript", category: "Programming", aliases: ["JS", "ECMAScript"] },
  ];
  it("maps spellings and aliases to one entry and leaves unknown names unmapped", () => {
    expect(normalizeSkillName(" React.js ")).toBe("reactjs");
    const matches = mapToTaxonomy(["react.js", "js", "Kotlin"], buildTaxonomyIndex(entries));
    expect(matches.map((m) => m.entry?.id ?? null)).toEqual(["react", "js", null]);
  });
});

describe("skill gaps (3.3)", () => {
  const report = computeSkillGaps(
    [
      { skill: "Java", weight: 3 },
      { skill: "SQL", weight: 3 },
      { skill: "Spring Boot", weight: 2 },
      { skill: "Docker", weight: 1 },
    ],
    [
      { skill: "java", verified: true },
      { skill: "SQL", verified: false },
    ]
  );

  it("counts only verified skills as met, and says why for each row", () => {
    expect(report.rows.map((row) => row.status)).toEqual(["MET", "CLAIMED", "MISSING", "MISSING"]);
    expect(report.rows[1].explanation).toMatch(/not verified/);
    expect(report.readiness).toBe(33); // 3 of 9 weight
  });

  it("orders gaps by weight, claimed before missing at the same weight", () => {
    expect(report.gaps.map((gap) => gap.skill)).toEqual(["SQL", "Spring Boot", "Docker"]);
  });

  it("reports 0 readiness, not NaN, for a role with no requirements", () => {
    expect(computeSkillGaps([], []).readiness).toBe(0);
  });
});

describe("mock assessment (3.4)", () => {
  const set: QuestionSetVersion = {
    id: "apt", version: 2,
    questions: [
      { id: "q1", round: "Aptitude", topic: "Percentages", prompt: "", options: ["a", "b"], answerIndex: 0, explanation: "" },
      { id: "q2", round: "Aptitude", topic: "Percentages", prompt: "", options: ["a", "b"], answerIndex: 1, explanation: "" },
      { id: "q3", round: "Technical", topic: "SQL", prompt: "", options: ["a", "b"], answerIndex: 1, explanation: "" },
      { id: "q4", round: "Technical", topic: "OOP", prompt: "", options: ["a", "b"], answerIndex: 0, explanation: "" },
    ],
  };

  it("draws the same subset for the same seed, and a different order for another", () => {
    expect(drawQuestions(set, 3, 42).map((q) => q.id)).toEqual(drawQuestions(set, 3, 42).map((q) => q.id));
    expect(drawQuestions(set, 4, 1).map((q) => q.id).sort()).toEqual(["q1", "q2", "q3", "q4"]);
  });

  it("scores by round and topic, and names weak topics", () => {
    const report = scoreAttempt(set, set.questions, { q1: 0, q2: 0, q3: 1, q4: null });
    expect(report).toMatchObject({ correct: 2, total: 4, percent: 50, questionSetVersion: "apt v2" });
    expect(report.byRound).toEqual([
      { round: "Aptitude", correct: 1, total: 2, percent: 50 },
      { round: "Technical", correct: 1, total: 2, percent: 50 },
    ]);
    expect(report.weakTopics).toEqual(["OOP", "Percentages"]);
    expect(report.items.find((item) => item.question.id === "q4")).toMatchObject({ chosen: null, correct: false });
  });
});

describe("cohort statistics (3.5, 3.11)", () => {
  it("gives a Wilson interval that stays inside 0–100", () => {
    expect(wilsonInterval(0, 10).low).toBe(0);
    const { low, high } = wilsonInterval(30, 100);
    expect(low).toBeGreaterThan(21);
    expect(high).toBeLessThan(40);
  });

  it("suppresses groups below the minimum cell size", () => {
    const rates = groupRates([{ group: "A", selected: 2, total: 4 }, { group: "B", selected: 20, total: 50 }], 10);
    expect(rates[0]).toMatchObject({ suppressed: true, rate: null });
    expect(rates[1]).toMatchObject({ suppressed: false, rate: 40 });
  });

  it("flags a group below four-fifths of the highest rate for review, ignoring suppressed ones", () => {
    const rates = groupRates(
      [
        { group: "Men", selected: 30, total: 100 },
        { group: "Women", selected: 18, total: 90 },
        { group: "Other", selected: 0, total: 3 },
      ],
      10
    );
    expect(disparityCheck(rates)).toEqual({ referenceGroup: "Men", flagged: [{ group: "Women", ratio: 0.67 }] });
  });
});

describe("outreach recipients (3.10)", () => {
  const contact = (over: Partial<CompanyContact>): CompanyContact => ({
    id: "c", company: "Acme", name: "HR", email: "hr@acme.test", segment: "Product", optedOut: false, hardBounced: false, ...over,
  });

  it("excludes opted-out, bounced, suppressed and duplicate addresses, with a reason each", () => {
    const { recipients, excluded } = resolveRecipients(
      "camp-1",
      [
        contact({ id: "1" }),
        contact({ id: "2", email: "HR@acme.test " }),
        contact({ id: "3", email: "no@x.test", optedOut: true }),
        contact({ id: "4", email: "gone@x.test", hardBounced: true }),
        contact({ id: "5", email: "blocked@x.test" }),
        contact({ id: "6", email: "core@x.test", segment: "Core engineering" }),
      ],
      ["Product"],
      ["BLOCKED@x.test"]
    );
    expect(recipients.map((r) => r.id)).toEqual(["1"]);
    expect(recipients[0].idempotencyKey).toBe("camp-1:hr@acme.test");
    expect(excluded.map((e) => e.reason)).toEqual(["Duplicate address", "Opted out", "Hard bounce", "Suppression list"]);
  });
});

describe("recruiter search (3.9)", () => {
  const candidate = (over: Partial<CandidateRecord>): CandidateRecord => ({
    id: "s", name: "Asha", department: "COMP", cgpa: 8.4, email: "asha@x.test", phone: "+91 90000 00000",
    appliedDriveIds: ["d1"], verifiedSkills: ["React"], claimedSkills: ["Node.js"], consentToShare: true, ...over,
  });

  it("shows only consenting applicants to granted drives, with only approved fields", () => {
    const results = searchCandidates(
      [
        candidate({ id: "1" }),
        candidate({ id: "2", consentToShare: false }),
        candidate({ id: "3", appliedDriveIds: ["d2"] }),
      ],
      [{ driveId: "d1", revokedAt: null }, { driveId: "d2", revokedAt: new Date() }],
      ["name", "department"],
      []
    );
    expect(results.map((r) => r.id)).toEqual(["1"]);
    expect(results[0].fields).toEqual({ name: "Asha", department: "COMP" });
  });

  it("filters on verified skills only, never claimed ones, and explains the match", () => {
    const people = [candidate({ id: "1" }), candidate({ id: "2", verifiedSkills: [], claimedSkills: ["React"] })];
    const results = searchCandidates(people, [{ driveId: "d1", revokedAt: null }], ["name"], ["react"]);
    expect(results.map((r) => r.id)).toEqual(["1"]);
    expect(results[0].reasons).toContain("Verified: react");
  });
});
