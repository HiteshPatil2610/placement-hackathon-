import type { ReactNode } from "react";

/**
 * The frame of every roadmap preview screen: the page title on the canvas,
 * then a banner that says plainly this is sample data that is not saved, so
 * a preview can never be mistaken for a working feature.
 */
export function PreviewPage({
  roadmapId,
  title,
  description,
  actions,
  children,
}: {
  /** The roadmap item, e.g. "2.1". */
  roadmapId: string;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gap: 20, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>{title}</h1>
          <p style={{ fontSize: 14, margin: "6px 0 0", maxWidth: 760 }}>{description}</p>
        </div>
        {actions}
      </div>

      <div
        className="card"
        role="note"
        style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 16px", borderLeft: "3px solid var(--amber)" }}
      >
        <span className="badge badge-amber" style={{ whiteSpace: "nowrap" }}>Preview · sample data</span>
        <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          Roadmap {roadmapId}. This screen shows how the feature will work, using made-up data. Buttons respond on
          this page, but nothing is saved, and the data resets when you reload.
        </span>
      </div>

      {children}
    </div>
  );
}

/** A labelled number for the top of a preview. */
export function PreviewStat({ label, value, caption }: { label: string; value: string | number; caption?: string }) {
  return (
    <div className="kpi-card">
      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.025em" }}>{value}</div>
      {caption && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{caption}</div>}
    </div>
  );
}

export function PreviewStats({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))" }}>
      {children}
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "3 Dec 2026" / "3 Dec 2026, 2:30 pm" in IST. Formatted by hand rather than
 * with toLocaleString, whose output differs between Node and browsers and
 * would make server and client render different text.
 */
export function formatIst(date: Date, withTime = false): string {
  const ist = new Date(new Date(date).getTime() + 330 * 60_000);
  const text = `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()}`;
  if (!withTime) return text;
  const hours = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${text}, ${hours % 12 || 12}:${minutes} ${hours < 12 ? "am" : "pm"}`;
}
