import { describe, it, expect } from "vitest";
import {
  DEFAULT_REJECTED_REASON,
  decideStudentAccessGate,
  type AccessRequestSnapshot,
} from "../domain/student-access-gate";

const request = (over: Partial<AccessRequestSnapshot> = {}): AccessRequestSnapshot => ({
  status: "PENDING",
  misNumber: "MIS123",
  email: "s@example.edu",
  createdAt: new Date("2026-10-01T00:00:00Z"),
  reviewNote: null,
  department: { name: "Computer Engineering" },
  ...over,
});

describe("decideStudentAccessGate — nothing opens before a Student record exists", () => {
  it("opens for a student with a record", () => {
    expect(decideStudentAccessGate(true, null).kind).toBe("open");
    expect(decideStudentAccessGate(true, request()).kind).toBe("open");
  });

  it("asks a new sign-up to register", () => {
    expect(decideStudentAccessGate(false, null)).toEqual({ kind: "register" });
  });

  it("shows the waiting screen for a pending request", () => {
    expect(decideStudentAccessGate(false, request())).toMatchObject({
      kind: "awaiting",
      departmentName: "Computer Engineering",
      rejectedReason: null,
    });
  });

  it("shows the decline reason, or a default one", () => {
    expect(
      decideStudentAccessGate(false, request({ status: "REJECTED", reviewNote: "Wrong MIS" }))
    ).toMatchObject({ kind: "awaiting", rejectedReason: "Wrong MIS" });
    expect(decideStudentAccessGate(false, request({ status: "REJECTED" }))).toMatchObject({
      rejectedReason: DEFAULT_REJECTED_REASON,
    });
  });

  it("asks a pending request without an MIS number to verify again", () => {
    expect(decideStudentAccessGate(false, request({ misNumber: null })).kind).toBe("register");
  });

  it("never opens without a record, even if the request says approved", () => {
    expect(decideStudentAccessGate(false, request({ status: "APPROVED" })).kind).toBe("register");
  });
});
