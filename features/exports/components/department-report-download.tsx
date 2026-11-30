"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { downloadCsv } from "@/lib/csv-export";
import { exportDepartmentReport } from "../actions/export-department-report";
import type { ReportFormat } from "../domain/placement-report";

/**
 * Download the department placement report with the filters the page is
 * showing. The server re-checks who is asking and builds the file.
 */
export function DepartmentReportDownload({
  batchYear,
  semester,
}: {
  batchYear: number | null;
  semester: number | null;
}) {
  const { toast } = useToast();
  const [format, setFormat] = useState<ReportFormat>("xlsx");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const result = await exportDepartmentReport({ batchYear, semester, format });
      if (!result.success) {
        toast({ title: "Report failed", description: result.error, variant: "destructive" });
        return;
      }
      if (result.format === "csv") {
        downloadCsv(result.filename, result.csv);
      } else {
        const bytes = Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(
          new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `${result.filename}.xlsx`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
      toast({ title: "Report ready", description: `Saved as ${result.filename}.${result.format}.` });
    } catch {
      toast({ title: "Report failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <label className="text-secondary" style={{ fontSize: 12 }} htmlFor="report-format">
        Format
      </label>
      <select
        id="report-format"
        className="input"
        style={{ maxWidth: 140 }}
        value={format}
        disabled={busy}
        onChange={(event) => setFormat(event.target.value as ReportFormat)}
      >
        <option value="xlsx">Excel (.xlsx)</option>
        <option value="csv">CSV</option>
      </select>
      <button
        type="button"
        className="btn btn-primary"
        onClick={run}
        disabled={busy}
        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
      >
        <Download size={16} aria-hidden /> {busy ? "Building…" : "Download report"}
      </button>
    </div>
  );
}
