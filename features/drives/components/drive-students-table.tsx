"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { DataTableFooter, DataTableSearch, initialsOf } from "@/components/shared/data-table";
import type { DriveStudentRow, DriveStudents } from "../queries/get-drive-students";
import { exportToCsv } from "@/lib/csv-export";
import { batchLabel, formatBatch } from "@/features/students/utils/batch";
import { FilterSheet, type FilterValues } from "@/components/shared/filter-sheet";

/**
 * Eligible Students and Registered Students for one drive.
 *
 * The rows arrive from the server already judged by the eligibility engine
 * (`getDriveStudents`); this table only filters and pages them. It never
 * decides who is eligible, so it cannot disagree with what a student sees.
 *
 *  - Eligible: the students the engine says can apply.
 *  - Registered: every student with an account, eligible or not, with why not.
 */

type Mode = "eligible" | "registered";

const PAGE_SIZE = 50;

const APPLICATION_LABEL: Record<string, string> = {
  IN_PROGRESS: "In progress",
  SELECTED: "Selected",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const ELIGIBILITY_BADGE: Record<DriveStudentRow["eligibility"], { text: string; tone: string }> = {
  ELIGIBLE: { text: "Eligible", tone: "badge-green" },
  PLACED: { text: "Placed", tone: "badge-gray" },
  INELIGIBLE: { text: "Not eligible", tone: "badge-amber" },
};


export function DriveStudentsTable({ mode, data }: { mode: Mode; data: DriveStudents }) {
  const [search, setSearch] = useState("");
  const [batch, setBatch] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [placement, setPlacement] = useState("");
  const [application, setApplication] = useState("");
  const [page, setPage] = useState(1);

  const base = useMemo(
    () =>
      data.students.filter((student) =>
        mode === "eligible" ? student.eligibility === "ELIGIBLE" : student.registered
      ),
    [data.students, mode]
  );

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return base.filter((student) => {
      if (term && !`${student.name} ${student.rollNumber ?? ""}`.toLowerCase().includes(term)) return false;
      if (batch && String(student.expectedPassoutYear ?? "") !== batch) return false;
      if (eligibility && student.eligibility !== eligibility) return false;
      if (placement === "placed" && !student.placed) return false;
      if (placement === "unplaced" && student.placed) return false;
      if (application === "none" && student.application) return false;
      if (application && application !== "none" && student.application?.status !== application) return false;
      return true;
    });
  }, [base, search, batch, eligibility, placement, application]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const reset = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  function handleExport() {
    exportToCsv(
      `${mode}_students_${new Date().toISOString().split("T")[0]}`,
      rows.map((student) => ({
        Name: student.name,
        "Roll Number": student.rollNumber ?? "",
        Batch: student.expectedPassoutYear ? batchLabel(student.expectedPassoutYear) : "",
        Eligibility: ELIGIBILITY_BADGE[student.eligibility].text,
        Reason: student.reason ?? "",
        Placed: student.placed ? "Yes" : "No",
        Application: student.application ? APPLICATION_LABEL[student.application.status] : "Not applied",
        Stage: student.application?.stageName ?? "",
      }))
    );
  }

  if (base.length === 0) {
    return (
      <section className="card dt-card">
        <div className="dt-empty">
          <strong>{mode === "eligible" ? "No eligible students" : "No registered students"}</strong>
          <span className="text-muted">
            {mode === "eligible"
              ? "No student in your department meets this drive's eligibility yet. Check the eligibility rules and batches."
              : "No student in your department has registered yet."}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="card dt-card">
      <div className="dt-toolbar">
        <DataTableSearch
          value={search}
          onChange={(value) => reset(setSearch)(value)}
          placeholder="Search name or roll number"
          label="Search students"
        />
        {/* Phones: one Filters button opening every filter at once. */}
        <FilterSheet
          values={{ batch, eligibility, placement, application }}
          defaults={{ batch: "", eligibility: "", placement: "", application: "" }}
          onApply={(values: FilterValues) => {
            setBatch(values.batch ?? "");
            setEligibility(values.eligibility ?? "");
            setPlacement(values.placement ?? "");
            setApplication(values.application ?? "");
            setPage(1);
          }}
          fields={[
            {
              field: {
                key: "batch",
                label: "Batch",
                type: "select",
                options: [
                  { value: "", label: "All batches" },
                  ...data.batchYears.map((year) => ({ value: String(year), label: `Batch ${batchLabel(year)}` })),
                ],
              },
            },
            {
              field: {
                key: "eligibility",
                label: "Eligibility",
                type: "choice",
                options: [
                  { value: "", label: "Any" },
                  { value: "ELIGIBLE", label: "Eligible" },
                  { value: "INELIGIBLE", label: "Not eligible" },
                  { value: "PLACED", label: "Placed" },
                ],
              },
              hidden: () => mode !== "registered",
            },
            {
              field: {
                key: "placement",
                label: "Placement status",
                type: "choice",
                options: [
                  { value: "", label: "Any" },
                  { value: "placed", label: "Placed" },
                  { value: "unplaced", label: "Not placed" },
                ],
              },
            },
            {
              field: {
                key: "application",
                label: "Application status",
                type: "choice",
                options: [
                  { value: "", label: "Any" },
                  { value: "none", label: "Not applied" },
                  { value: "IN_PROGRESS", label: "In progress" },
                  { value: "SELECTED", label: "Selected" },
                  { value: "REJECTED", label: "Rejected" },
                ],
              },
            },
          ]}
        />
        <select className="filters-inline select" value={batch} onChange={(e) => reset(setBatch)(e.target.value)} aria-label="Batch">
          <option value="">All batches</option>
          {data.batchYears.map((year) => (
            <option key={year} value={String(year)}>
              Batch {batchLabel(year)}
            </option>
          ))}
        </select>
        {mode === "registered" && (
          <select
            className="filters-inline select"
            value={eligibility}
            onChange={(e) => reset(setEligibility)(e.target.value)}
            aria-label="Eligibility"
          >
            <option value="">Any eligibility</option>
            <option value="ELIGIBLE">Eligible</option>
            <option value="INELIGIBLE">Not eligible</option>
            <option value="PLACED">Placed</option>
          </select>
        )}
        <select
          className="filters-inline select"
          value={placement}
          onChange={(e) => reset(setPlacement)(e.target.value)}
          aria-label="Placement status"
        >
          <option value="">Any placement</option>
          <option value="placed">Placed</option>
          <option value="unplaced">Not placed</option>
        </select>
        <select
          className="filters-inline select"
          value={application}
          onChange={(e) => reset(setApplication)(e.target.value)}
          aria-label="Application status"
        >
          <option value="">Any application</option>
          <option value="none">Not applied</option>
          <option value="IN_PROGRESS">In progress</option>
          <option value="SELECTED">Selected</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <span className="dt-toolbar-end">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={rows.length === 0}>
            <Download size={14} aria-hidden /> Export
          </button>
        </span>
      </div>

      {data.truncated && (
        <div className="dt-error" role="status" style={{ background: "var(--amber-light)", color: "var(--amber)" }}>
          Your department has more students than can be listed here; the first {data.students.length} are shown.
        </div>
      )}

      {rows.length === 0 ? (
        <div className="dt-empty">
          <strong>No students match these filters</strong>
          <span className="text-muted">Clear the search or a filter.</span>
        </div>
      ) : (
        <div className="table-wrap dt-table-wrap">
          <table className="dt-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Batch</th>
                <th>Eligibility</th>
                <th>Application</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((student) => {
                const badge = ELIGIBILITY_BADGE[student.eligibility];
                return (
                  <tr key={student.id}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar" aria-hidden>
                          {initialsOf(student.name)}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">{student.name}</span>
                          <span className="dt-meta dt-mono">{student.rollNumber ?? "No roll number"}</span>
                        </span>
                      </span>
                    </td>
                    <td className="dt-nowrap">{formatBatch(student.expectedPassoutYear)}</td>
                    <td>
                      <span className={`badge ${badge.tone}`}>
                        {student.placed && student.eligibility === "ELIGIBLE" ? "Eligible upgrade" : badge.text}
                      </span>
                      {student.placed && student.eligibility !== "PLACED" && (
                        <span className="dt-sub-badge">
                          <span className="badge badge-teal">Placed</span>
                        </span>
                      )}
                      {student.reason && <span className="dt-meta" style={{ marginTop: 4 }}>{student.reason}</span>}
                    </td>
                    <td>
                      {student.application ? (
                        <>
                          <span className="dt-name">{APPLICATION_LABEL[student.application.status]}</span>
                          {student.application.stageName && <span className="dt-meta">{student.application.stageName}</span>}
                        </>
                      ) : (
                        <span className="text-muted">Not applied</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <DataTableFooter page={current} pageSize={PAGE_SIZE} totalCount={rows.length} onPageChange={setPage} noun="students" />
    </section>
  );
}
