"use client";

import type { ReactNode } from "react";
import UrlField from "@/components/ui/url-field";
import TimePicker from "@/components/ui/time-picker";
import DateTimePicker from "@/components/ui/date-time-picker";
import { formatReportingTime, isLegacyReportingTime, toTimeInput } from "../domain/reporting-time";
import type { PreDriveSessionMode } from "../domain/pre-drive-session";

/**
 * The Drive Day Logistics card (Item 13) — the one card for the practical
 * details of a drive, used by both entry points: a department posting its own
 * drive (`DriveForm`) and a department configuring its instance of a central
 * drive (`DepartmentDriveConfigPanel`). It replaces two separate copies that
 * had drifted apart — different fields, and on department drives an
 * instructions box that could not even be typed into.
 *
 * Every field is optional (owner's decision): a drive can go live before the
 * room is booked. Field names follow the department instance's columns; the
 * department drive form maps `coordinatorName`/`coordinatorPhone` onto the
 * drive's `contactPerson`/`contactPhone`.
 *
 * The reporting time is picked on a clock ("HH:MM"); see
 * `domain/reporting-time.ts` for how older free-text values are handled. The
 * pre-placement talk is a question first — is there one? — and then online
 * (link + when) or offline (venue + when); `domain/pre-drive-session.ts`
 * clears whatever the chosen mode does not use when it is saved.
 */

export interface DriveLogisticsValues {
  venue: string;
  reportingTime: string;
  seatingAllocation: string;
  coordinatorName: string;
  coordinatorPhone: string;
  coordinatorEmail: string;
  /** Null until the admin answers "is there a pre-placement talk?". */
  pptMode: PreDriveSessionMode | null;
  pptLink: string;
  pptVenue: string;
  /** A date-and-time picker value, India time. */
  pptAt: string;
  specialInstructions: string;
}

export type DriveLogisticsField = Exclude<keyof DriveLogisticsValues, "pptMode">;

/** The eight things an admin can fill in; the talk counts once, when answered. */
export const LOGISTICS_ITEM_COUNT = 8;

const withScheme = (value: string) => (value ? (value.startsWith("http") ? value : `https://${value}`) : "");
const withoutScheme = (value: string) => (value || "").replace(/^https?:\/\//i, "");

function filledCount(values: DriveLogisticsValues): number {
  const text = [
    values.venue,
    values.reportingTime,
    values.seatingAllocation,
    values.coordinatorName,
    values.coordinatorPhone,
    values.coordinatorEmail,
    values.specialInstructions,
  ].filter((value) => value.trim() !== "").length;
  return text + (values.pptMode ? 1 : 0);
}

/** What a student's drive page will show, from what is filled in. */
export function logisticsSummary(values: DriveLogisticsValues): string[] {
  const parts: string[] = [];
  if (values.venue.trim()) parts.push(values.venue.trim());
  if (values.reportingTime.trim()) parts.push(`report ${formatReportingTime(values.reportingTime)}`);
  if (values.coordinatorName.trim()) parts.push(`contact ${values.coordinatorName.trim()}`);
  if (values.pptMode === "ONLINE") parts.push("online pre-placement talk");
  if (values.pptMode === "OFFLINE") {
    parts.push(values.pptVenue.trim() ? `pre-placement talk at ${values.pptVenue.trim()}` : "pre-placement talk in person");
  }
  if (values.specialInstructions.trim()) parts.push("instructions");
  return parts;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: 18 }}>
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          color: "var(--text-secondary)",
          marginBottom: 10,
        }}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

function Choice<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  name: string;
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <label id={`${name}-label`}>{label}</label>
      <div role="radiogroup" aria-labelledby={`${name}-label`} style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }}>
        {options.map((option) => (
          <label key={option.value} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 400 }}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              disabled={disabled}
              // `.field input` is full-width; a radio keeps its own size.
              style={{ width: "auto", flex: "none", margin: 0 }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function DriveLogisticsCard({
  values,
  onChange,
  onPptModeChange,
  disabled = false,
  errors = {},
  idPrefix = "logistics",
}: {
  values: DriveLogisticsValues;
  onChange: (field: DriveLogisticsField, value: string) => void;
  onPptModeChange: (mode: PreDriveSessionMode) => void;
  disabled?: boolean;
  errors?: Partial<Record<keyof DriveLogisticsValues, string | undefined>>;
  /** Keeps label/input ids unique if two cards ever share a page. */
  idPrefix?: string;
}) {
  const id = (field: keyof DriveLogisticsValues) => `${idPrefix}-${field}`;
  const filled = filledCount(values);
  const summary = logisticsSummary(values);
  const legacyReportingTime = isLegacyReportingTime(values.reportingTime);
  const hasTalk = values.pptMode === "ONLINE" || values.pptMode === "OFFLINE";

  const errorHint = (field: keyof DriveLogisticsValues) =>
    errors[field] ? (
      <span className="field-hint" style={{ color: "var(--red)" }}>
        {errors[field]}
      </span>
    ) : null;

  const input = (
    field: DriveLogisticsField,
    label: string,
    placeholder: string,
    type: "text" | "tel" | "email" = "text"
  ) => (
    <div className="field" style={{ marginBottom: 0 }}>
      <label htmlFor={id(field)}>{label}</label>
      <input
        id={id(field)}
        type={type}
        value={values[field]}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(field, e.target.value)}
      />
      {errorHint(field)}
    </div>
  );

  const talkTime = (
    <div className="field" style={{ marginBottom: 0 }}>
      <label htmlFor={id("pptAt")}>Date &amp; time</label>
      <DateTimePicker
        id={id("pptAt")}
        value={values.pptAt}
        onChange={(value) => onChange("pptAt", value)}
        placeholder="Pick a date & time"
        disabled={disabled}
      />
      {errorHint("pptAt")}
    </div>
  );

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h3 className="section-title" style={{ margin: 0 }}>
          Drive Day Logistics
        </h3>
        <span className={`badge ${filled > 0 ? "badge-green" : "badge-gray"}`} style={{ fontSize: 11 }}>
          {filled > 0 ? `${filled} of ${LOGISTICS_ITEM_COUNT} filled in` : "Optional · not set yet"}
        </span>
      </div>
      <p className="text-secondary" style={{ fontSize: 12, margin: "6px 0 0" }}>
        The practical details students need on the day. All optional — you can publish now and add the
        room later.
      </p>

      <Group title="Where & when">
        <div className="field-row">
          {input("venue", "Venue", "e.g. Main Auditorium, Block A")}
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={id("reportingTime")}>Reporting time</label>
            <TimePicker
              id={id("reportingTime")}
              value={toTimeInput(values.reportingTime)}
              onChange={(value) => onChange("reportingTime", value)}
              placeholder="Pick a time"
              disabled={disabled}
            />
            {legacyReportingTime && !errors.reportingTime && (
              <span className="field-hint">
                Saved earlier as “{values.reportingTime.trim()}”. Pick the time on the clock to replace it.
              </span>
            )}
            {errorHint("reportingTime")}
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          {input("seatingAllocation", "Seating allocation", "e.g. Hall B-201 (Roll 1–75), Lab 3 (76+)")}
        </div>
      </Group>

      <Group title="Who to contact">
        <div className="field-row">
          {input("coordinatorName", "Coordinator", "e.g. Prof. S. R. Deshmukh")}
          {input("coordinatorPhone", "Phone", "e.g. 98000 12345", "tel")}
        </div>
        <div style={{ marginTop: 12 }}>
          {input("coordinatorEmail", "Email", "e.g. cse.placement@college.edu", "email")}
        </div>
      </Group>

      <Group title="Before the drive">
        <Choice
          name={id("pptMode")}
          label="Is there a pre-placement talk before the drive?"
          options={[
            { value: "YES", label: "Yes" },
            { value: "NO", label: "No" },
          ]}
          value={values.pptMode === null ? null : hasTalk ? "YES" : "NO"}
          // "Yes" starts on online; the admin switches below if it is in person.
          onChange={(answer) => {
            if (answer === "NO") onPptModeChange("NONE");
            else if (!hasTalk) onPptModeChange("ONLINE");
          }}
          disabled={disabled}
        />

        {hasTalk && (
          <div
            style={{
              marginTop: 12,
              padding: "12px 14px",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              display: "grid",
              gap: 12,
            }}
          >
            <Choice
              name={id("pptMode") + "-how"}
              label="How will it be held?"
              options={[
                { value: "ONLINE", label: "Online" },
                { value: "OFFLINE", label: "Offline (in person)" },
              ]}
              value={values.pptMode}
              onChange={(mode) => onPptModeChange(mode)}
              disabled={disabled}
            />

            {values.pptMode === "ONLINE" ? (
              <div className="field-row">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={id("pptLink")}>Meeting link</label>
                  <UrlField
                    id={id("pptLink")}
                    placeholder="meet.google.com/xyz-abc-def"
                    value={withoutScheme(values.pptLink)}
                    onChange={(value) => onChange("pptLink", withScheme(value))}
                    disabled={disabled}
                  />
                  {errorHint("pptLink")}
                </div>
                {talkTime}
              </div>
            ) : (
              <div className="field-row">
                {input("pptVenue", "Where", "e.g. Seminar Hall, Block C")}
                {talkTime}
              </div>
            )}
            {errorHint("pptMode")}
          </div>
        )}

        <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
          <label htmlFor={id("specialInstructions")}>Instructions for students</label>
          <textarea
            id={id("specialInstructions")}
            rows={3}
            value={values.specialInstructions}
            placeholder="e.g. Carry college ID and 2 printed copies of your resume. Formal dress."
            disabled={disabled}
            onChange={(e) => onChange("specialInstructions", e.target.value)}
            style={{ resize: "vertical" }}
          />
          {errorHint("specialInstructions")}
        </div>
      </Group>

      <div
        style={{
          marginTop: 18,
          paddingTop: 12,
          borderTop: "1px solid var(--border)",
          fontSize: 12,
          color: "var(--text-secondary)",
        }}
      >
        <strong style={{ color: "var(--text-primary)" }}>Students will see:</strong>{" "}
        {summary.length > 0 ? summary.join(" · ") : "nothing yet — the section stays hidden until something is filled in."}
      </div>
    </div>
  );
}
