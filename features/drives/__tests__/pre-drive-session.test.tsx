import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  formatReportingTime,
  isLegacyReportingTime,
  normalizeReportingTime,
  toTimeInput,
} from "../domain/reporting-time";
import {
  describePreDriveSession,
  preDriveSessionColumns,
  preDriveSessionLine,
  preDriveSessionModeOf,
} from "../domain/pre-drive-session";
import { fromIndiaDateTimeInput, toIndiaDateTimeInput } from "../domain/drive-window";
import { resolveDepartmentDrive, type InstanceOverrides } from "../domain/resolve-department-drive";
import { driveDepartmentConfigSchema } from "../schemas/drive-department-config";
import { DriveLogisticsCard, logisticsSummary, type DriveLogisticsValues } from "../components/drive-logistics-card";

/**
 * Drive Day Logistics, round two: the reporting time is picked on a clock,
 * and "Before the drive" asks whether there is a pre-placement talk, then
 * whether it is online (link + when) or offline (venue + when).
 */

describe("reporting time", () => {
  it("reads picker values and plainly written times as HH:MM", () => {
    expect(toTimeInput("08:30")).toBe("08:30");
    expect(toTimeInput("8:30 AM")).toBe("08:30");
    expect(toTimeInput("8.30 am")).toBe("08:30");
    expect(toTimeInput("12:15 PM")).toBe("12:15");
    expect(toTimeInput("12:15 a.m.")).toBe("00:15");
    expect(toTimeInput("2 PM")).toBe("14:00");
    expect(toTimeInput("14:00")).toBe("14:00");
    expect(toTimeInput("9:05")).toBe("09:05");
  });

  it("does not guess at anything else", () => {
    expect(toTimeInput("08:30 AM (gate closes 08:50)")).toBe("");
    expect(toTimeInput("morning")).toBe("");
    expect(toTimeInput("13:30 PM")).toBe("");
    expect(toTimeInput("25:00")).toBe("");
    expect(toTimeInput("8")).toBe("");
    expect(toTimeInput(null)).toBe("");
  });

  it("flags legacy text so the card can show it, and leaves it for validation to name", () => {
    expect(isLegacyReportingTime("08:30 AM (gate closes 08:50)")).toBe(true);
    expect(isLegacyReportingTime("8:30 AM")).toBe(false);
    expect(isLegacyReportingTime("")).toBe(false);
    expect(normalizeReportingTime(" 8:30 AM ")).toBe("08:30");
    expect(normalizeReportingTime("after lunch")).toBe("after lunch");
  });

  it("shows students a 12-hour time, and legacy text as written", () => {
    expect(formatReportingTime("08:30")).toBe("8:30 AM");
    expect(formatReportingTime("00:05")).toBe("12:05 AM");
    expect(formatReportingTime("12:00")).toBe("12:00 PM");
    expect(formatReportingTime("17:45")).toBe("5:45 PM");
    expect(formatReportingTime("After lunch")).toBe("After lunch");
    expect(formatReportingTime(null)).toBe("");
  });

  it("the instance schema accepts only a picked time (or blank)", () => {
    const parse = (reportingTime: string) =>
      driveDepartmentConfigSchema.safeParse({ driveId: "d1", reportingTime }).success;
    expect(parse("08:30")).toBe(true);
    expect(parse("")).toBe(true);
    expect(parse("after lunch")).toBe(false);
    expect(parse("24:00")).toBe(false);
  });
});

describe("India date-and-time picker values", () => {
  it("round-trips through the stored instant", () => {
    const at = fromIndiaDateTimeInput("2026-10-07T16:00");
    expect(at?.toISOString()).toBe("2026-10-07T10:30:00.000Z");
    expect(toIndiaDateTimeInput(at)).toBe("2026-10-07T16:00");
  });

  it("refuses dates and times that do not exist", () => {
    expect(fromIndiaDateTimeInput("2026-02-30T10:00")).toBeNull();
    expect(fromIndiaDateTimeInput("2026-10-07T24:00")).toBeNull();
    expect(fromIndiaDateTimeInput("tomorrow")).toBeNull();
    expect(toIndiaDateTimeInput(null)).toBe("");
  });
});

describe("the pre-placement talk columns", () => {
  const at = new Date("2026-10-07T10:30:00.000Z");

  it("online keeps the link and time, never a venue", () => {
    expect(
      preDriveSessionColumns({ mode: "ONLINE", link: "https://meet.example/x", venue: "Hall A", at })
    ).toEqual({ pptMode: "ONLINE", pptLink: "https://meet.example/x", pptVenue: null, pptAt: at });
  });

  it("offline keeps the venue and time, never a link", () => {
    expect(
      preDriveSessionColumns({ mode: "OFFLINE", link: "https://meet.example/x", venue: " Hall A ", at })
    ).toEqual({ pptMode: "OFFLINE", pptLink: null, pptVenue: "Hall A", pptAt: at });
  });

  it("no talk clears everything", () => {
    expect(preDriveSessionColumns({ mode: "NONE", link: "https://meet.example/x", venue: "Hall A", at })).toEqual({
      pptMode: "NONE",
      pptLink: null,
      pptVenue: null,
      pptAt: null,
    });
  });

  it("unanswered keeps only a link (a master drive, or an older one)", () => {
    expect(preDriveSessionColumns({ mode: null, link: "https://meet.example/x", venue: "Hall A", at })).toEqual({
      pptMode: null,
      pptLink: "https://meet.example/x",
      pptVenue: null,
      pptAt: null,
    });
  });
});

describe("what students are told", () => {
  const at = new Date("2026-10-07T10:30:00.000Z");

  it("an older drive with only a link reads as an online talk", () => {
    expect(preDriveSessionModeOf({ pptMode: null, pptLink: "https://meet.example/x" })).toBe("ONLINE");
    expect(describePreDriveSession({ pptMode: null, pptLink: "https://meet.example/x" })).toEqual({
      mode: "ONLINE",
      link: "https://meet.example/x",
      at: null,
    });
  });

  it("nothing for no talk, or an unanswered drive without a link", () => {
    expect(describePreDriveSession({ pptMode: "NONE", pptLink: "https://meet.example/x" })).toBeNull();
    expect(describePreDriveSession({ pptMode: null, pptLink: null })).toBeNull();
  });

  it("offline: where and when", () => {
    const session = describePreDriveSession({ pptMode: "OFFLINE", pptVenue: "Seminar Hall", pptAt: at });
    expect(session).toEqual({ mode: "OFFLINE", venue: "Seminar Hall", at });
    expect(preDriveSessionLine(session!)).toMatch(/^In person at Seminar Hall · .*7 Oct,? 2026.*4:00/);
  });

  it("online without a link yet says so to the admin", () => {
    const session = describePreDriveSession({ pptMode: "ONLINE", pptLink: null, pptAt: at });
    expect(preDriveSessionLine(session!)).toMatch(/^Online · .* · link not added yet$/);
  });
});

describe("a department's talk replaces the master's as one group", () => {
  const master = {
    roleName: "SE",
    jobDescriptionText: null,
    requirements: null,
    skills: null,
    nextStageDate: new Date("2026-11-01T00:00:00Z"),
    applicationDeadline: new Date("2026-10-20T00:00:00Z"),
    selectionRounds: "[]",
    minCGPA: 7,
    maxActiveBacklogs: 0,
    applicationFields: null,
    venue: null,
    reportingTime: null,
    contactPerson: null,
    contactPhone: null,
    pptLink: "https://meet.example/master",
    pptMode: null,
    pptVenue: null,
    pptAt: null,
  };

  it("an instance that has not answered inherits the master's link", () => {
    const resolved = resolveDepartmentDrive(master, { pptMode: null, pptLink: null });
    expect(describePreDriveSession(resolved)).toEqual({ mode: "ONLINE", link: "https://meet.example/master", at: null });
  });

  it("\"no talk\" on the instance hides the master's link", () => {
    const resolved = resolveDepartmentDrive(master, { pptMode: "NONE", pptLink: null } as InstanceOverrides);
    expect(resolved.pptLink).toBeNull();
    expect(describePreDriveSession(resolved)).toBeNull();
  });

  it("an offline talk on the instance does not carry the master's link", () => {
    const at = new Date("2026-10-07T10:30:00.000Z");
    const resolved = resolveDepartmentDrive(master, { pptMode: "OFFLINE", pptVenue: "Hall C", pptAt: at, pptLink: null });
    expect(resolved.pptLink).toBeNull();
    expect(describePreDriveSession(resolved)).toEqual({ mode: "OFFLINE", venue: "Hall C", at });
  });
});

describe("the card", () => {
  const empty: DriveLogisticsValues = {
    venue: "",
    reportingTime: "",
    seatingAllocation: "",
    coordinatorName: "",
    coordinatorPhone: "",
    coordinatorEmail: "",
    pptMode: null,
    pptLink: "",
    pptVenue: "",
    pptAt: "",
    specialInstructions: "",
  };
  const render = (values: DriveLogisticsValues) =>
    renderToStaticMarkup(
      <DriveLogisticsCard values={values} onChange={() => {}} onPptModeChange={() => {}} idPrefix="t" />
    );

  it("unanswered: neither Yes nor No picked, no talk fields, instructions still there", () => {
    const html = render(empty);
    expect(html).not.toMatch(/<input[^>]*type="radio"[^>]*checked/);
    expect(html).not.toContain('id="t-pptLink"');
    expect(html).not.toContain('id="t-pptVenue"');
    expect(html).toContain('id="t-specialInstructions"');
  });

  it("no talk: only the question, instructions still there", () => {
    const html = render({ ...empty, pptMode: "NONE" });
    expect(html).not.toContain("How will it be held?");
    expect(html).toContain('id="t-specialInstructions"');
  });

  it("online: meeting link and date & time, no venue", () => {
    const html = render({ ...empty, pptMode: "ONLINE" });
    expect(html).toContain("How will it be held?");
    expect(html).toContain('id="t-pptLink"');
    expect(html).toMatch(/<button[^>]*id="t-pptAt"/);
    expect(html).not.toContain('id="t-pptVenue"');
  });

  it("offline: where and date & time, no link", () => {
    const html = render({ ...empty, pptMode: "OFFLINE" });
    expect(html).toContain('id="t-pptVenue"');
    expect(html).toContain('id="t-pptAt"');
    expect(html).not.toContain('id="t-pptLink"');
  });

  it("shows a legacy reporting time so the admin knows what they replace", () => {
    const html = render({ ...empty, reportingTime: "08:30 AM (gate closes 08:50)" });
    expect(html).toContain("Saved earlier as “08:30 AM (gate closes 08:50)”");
  });

  it("the summary tells the admin what students will see", () => {
    expect(
      logisticsSummary({ ...empty, reportingTime: "08:30", pptMode: "OFFLINE", pptVenue: "Hall C" })
    ).toEqual(["report 8:30 AM", "pre-placement talk at Hall C"]);
    expect(logisticsSummary({ ...empty, pptMode: "NONE" })).toEqual([]);
  });
});
