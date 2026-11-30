import { describe, it, expect } from "vitest";
import { skillState, daysUntilExpiry, type SkillAssertion } from "../domain/skill-lifecycle";
import { effectiveConsents, isGranted, toggleConsent, type ConsentEvent, type ConsentPurpose } from "../domain/consent-ledger";
import { decideReview, type ReviewItem } from "../domain/review-workflow";
import { findClashes, overlaps, validateEvent, type ScheduleEvent } from "../domain/schedule-clash";

/**
 * The rules behind the Part 2 previews. The screens run on sample data, but
 * these functions are the real rules the full build will call.
 */

const NOW = new Date("2026-11-30T10:00:00Z");
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

describe("skill lifecycle (2.1)", () => {
  const base: SkillAssertion = { skillName: "Java", observed: false, evidence: [], verification: null };
  const evidence = (status: "ACTIVE" | "REVOKED" | "DELETED" = "ACTIVE") => ({
    id: "e1", kind: "CERTIFICATE" as const, title: "Java SE certificate", addedAt: day(-30), status,
  });
  const verification = (over: Partial<NonNullable<SkillAssertion["verification"]>> = {}) => ({
    verifiedAt: day(-10), expiresAt: day(355), verifier: "Prof. Kulkarni", method: "Certificate check",
    confidence: "HIGH" as const, rationale: "Issuer confirmed", revokedAt: null, ...over,
  });

  it("walks Claimed -> Observed -> Evidence linked -> Verified", () => {
    expect(skillState(base, NOW)).toBe("CLAIMED");
    expect(skillState({ ...base, observed: true }, NOW)).toBe("OBSERVED");
    expect(skillState({ ...base, evidence: [evidence()] }, NOW)).toBe("EVIDENCE_LINKED");
    expect(skillState({ ...base, evidence: [evidence()], verification: verification() }, NOW)).toBe("VERIFIED");
  });

  it("is Expired once the verification lapses", () => {
    expect(skillState({ ...base, evidence: [evidence()], verification: verification({ expiresAt: day(-1) }) }, NOW)).toBe("EXPIRED");
  });

  it("never stays Verified when its evidence is revoked or deleted, or the verification revoked", () => {
    expect(skillState({ ...base, evidence: [evidence("REVOKED")], verification: verification() }, NOW)).toBe("CLAIMED");
    expect(skillState({ ...base, observed: true, evidence: [evidence("DELETED")], verification: verification() }, NOW)).toBe("OBSERVED");
    expect(skillState({ ...base, evidence: [evidence()], verification: verification({ revokedAt: day(-1) }) }, NOW)).toBe("EVIDENCE_LINKED");
  });

  it("counts days to expiry only for a verified skill", () => {
    expect(daysUntilExpiry({ ...base, evidence: [evidence()], verification: verification({ expiresAt: day(20) }) }, NOW)).toBe(20);
    expect(daysUntilExpiry({ ...base, evidence: [evidence()] }, NOW)).toBeNull();
  });
});

describe("consent ledger (2.2)", () => {
  const purposes: ConsentPurpose[] = [
    { id: "placement", label: "Placement processing", description: "", noticeVersion: "v3", required: true },
    { id: "github", label: "GitHub evidence import", description: "", noticeVersion: "v2" },
    { id: "research", label: "Anonymous research", description: "", noticeVersion: "v1" },
  ];
  const events: ConsentEvent[] = [
    { purposeId: "placement", action: "GRANTED", at: day(-100), noticeVersion: "v2", by: "student" },
    { purposeId: "github", action: "GRANTED", at: day(-50), noticeVersion: "v2", by: "student" },
    { purposeId: "github", action: "WITHDRAWN", at: day(-5), noticeVersion: "v2", by: "student" },
  ];

  it("takes the latest event per purpose", () => {
    const byId = Object.fromEntries(effectiveConsents(purposes, events).map((c) => [c.purpose.id, c]));
    expect(byId.placement).toMatchObject({ status: "GRANTED", noticeVersion: "v2", needsReconsent: true });
    expect(byId.github).toMatchObject({ status: "WITHDRAWN", needsReconsent: false });
    expect(byId.research).toMatchObject({ status: "NEVER_ASKED", since: null });
  });

  it("stops a withdrawn purpose immediately", () => {
    expect(isGranted("github", purposes, events)).toBe(false);
    expect(isGranted("placement", purposes, events)).toBe(true);
  });

  it("records a toggle as a new event and refuses to withdraw a required purpose", () => {
    const [placement, github] = effectiveConsents(purposes, events);
    expect(toggleConsent(purposes[1], github, "student", NOW)).toMatchObject({ action: "GRANTED", noticeVersion: "v2" });
    expect(() => toggleConsent(purposes[0], placement, "student", NOW)).toThrow(/required/);
  });
});

describe("review workflow (2.3, 2.7)", () => {
  const item: ReviewItem = { state: "PROPOSED", proposedBy: "agent", decidedBy: null };
  const reviewer = { id: "prof", mayReview: true };

  it("lets a permitted human approve, and only then execute", () => {
    expect(decideReview(item, "approve", reviewer)).toEqual({ ok: true, next: "APPROVED" });
    expect(decideReview(item, "execute", reviewer).ok).toBe(false);
    expect(decideReview({ ...item, state: "APPROVED", decidedBy: "prof" }, "execute", reviewer)).toEqual({ ok: true, next: "EXECUTED" });
    expect(decideReview({ ...item, state: "APPROVED", decidedBy: null }, "execute", reviewer).ok).toBe(false);
  });

  it("refuses the proposer, a non-reviewer, and a reject or return without a reason", () => {
    expect(decideReview(item, "approve", { id: "agent", mayReview: true }).ok).toBe(false);
    expect(decideReview(item, "approve", { id: "x", mayReview: false }).ok).toBe(false);
    expect(decideReview(item, "reject", reviewer).ok).toBe(false);
    expect(decideReview(item, "reject", reviewer, "Rule applied correctly")).toEqual({ ok: true, next: "REJECTED" });
    expect(decideReview(item, "return", reviewer, " ").ok).toBe(false);
  });

  it("allows resubmitting a returned item, and nothing after a final state", () => {
    expect(decideReview({ ...item, state: "RETURNED" }, "resubmit", reviewer)).toEqual({ ok: true, next: "PROPOSED" });
    expect(decideReview({ ...item, state: "REJECTED" }, "approve", reviewer).ok).toBe(false);
  });
});

describe("schedule clash (2.5)", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 3, h));
  const event = (over: Partial<ScheduleEvent>): ScheduleEvent => ({
    id: "e", title: "Event", kind: "INTERVIEW", start: at(4), end: at(7), resourceIds: ["seminar-a"], departmentCodes: ["COMP"], ...over,
  });

  it("treats touching events as not overlapping", () => {
    expect(overlaps(event({ start: at(4), end: at(6) }), event({ start: at(6), end: at(8) }))).toBe(false);
    expect(overlaps(event({ start: at(4), end: at(7) }), event({ start: at(6), end: at(8) }))).toBe(true);
  });

  it("flags an overlap that shares a room or a department, naming what is shared", () => {
    const existing = [
      event({ id: "a", start: at(5), end: at(8), resourceIds: ["seminar-a"], departmentCodes: ["IT"] }),
      event({ id: "b", start: at(5), end: at(8), resourceIds: ["lab-3"], departmentCodes: ["COMP"] }),
      event({ id: "c", start: at(5), end: at(8), resourceIds: ["lab-3"], departmentCodes: ["MECH"] }),
      event({ id: "d", start: at(9), end: at(10) }),
    ];
    const clashes = findClashes(event({ id: "new" }), existing);
    expect(clashes.map((c) => c.event.id)).toEqual(["a", "b"]);
    expect(clashes[0]).toMatchObject({ sharedResources: ["seminar-a"], sharedDepartments: [] });
    expect(clashes[1]).toMatchObject({ sharedResources: [], sharedDepartments: ["COMP"] });
  });

  it("never compares an event with itself, and validates the times", () => {
    const self = event({ id: "same" });
    expect(findClashes(self, [self])).toEqual([]);
    expect(validateEvent({ title: "PPT", start: at(5), end: at(5) })).toMatch(/end after/);
    expect(validateEvent({ title: " ", start: at(5), end: at(6) })).toMatch(/title/);
    expect(validateEvent({ title: "PPT", start: at(5), end: at(6) })).toBeNull();
  });
});
