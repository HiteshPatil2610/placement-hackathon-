import { describe, expect, it } from "vitest";
import { isAcademicRecordConfirmed } from "../utils/academic-verification";

const verified = {
  verificationStatus: "VERIFIED",
  dataSource: "ADMIN_ATTESTATION",
  version: 3,
  verifiedVersion: 3,
};

describe("isAcademicRecordConfirmed", () => {
  it("confirms only the attested current version", () => {
    expect(isAcademicRecordConfirmed(verified)).toBe(true);
  });

  it("treats a self-reported, rejected, stale or missing record as provisional", () => {
    expect(isAcademicRecordConfirmed({ ...verified, verificationStatus: "SELF_REPORTED", dataSource: "STUDENT_SELF_REPORT", verifiedVersion: null })).toBe(false);
    expect(isAcademicRecordConfirmed({ ...verified, verificationStatus: "REJECTED" })).toBe(false);
    expect(isAcademicRecordConfirmed({ ...verified, version: 4 })).toBe(false);
    expect(isAcademicRecordConfirmed({ ...verified, dataSource: "STUDENT_SELF_REPORT" })).toBe(false);
    expect(isAcademicRecordConfirmed(null)).toBe(false);
  });
});
