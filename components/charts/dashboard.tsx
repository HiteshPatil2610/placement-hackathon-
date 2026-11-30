import Link from "next/link";
import { Children, Fragment, type ReactNode } from "react";
import { Info } from "lucide-react";

/**
 * Dashboard layout pieces (2026-12-01), from the dashboard-design guidance
 * (abdiraimov-otabek/dashboard-design-skill, MIT), drawn in CampusHire's own
 * tokens and chart kit. The ideas taken:
 *  - Wordless: names, numbers and a two- or three-word baseline on screen;
 *    every explanation is a tooltip (`InfoTip`, `data-tip`).
 *  - One KPI strip: tiles in one card split by hairlines.
 *  - Attention lives on the data: a flag on the row that has the problem,
 *    with its action beside it.
 *  - Ranked lists with a slim share bar along the row's bottom edge.
 *  - A funnel as steps of equal height with the drop between them.
 * CSS: "Dashboard layout" in globals.css.
 */

/** The ⓘ that holds what used to be a sentence on the page. */
export function InfoTip({ text }: { text: string }) {
  return (
    <span className="dash-info" data-tip={text} tabIndex={0} role="note" aria-label={text}>
      <Info size={14} aria-hidden />
    </span>
  );
}

/** Title (with its explanation as a tooltip) left, the page's controls right. */
export function DashHeader({ title, info, children }: { title: string; info?: string; children?: ReactNode }) {
  return (
    <div className="dash-header on-navy">
      <h1 className="page-title dash-header-title">
        {title}
        {info && <InfoTip text={info} />}
      </h1>
      {children && <div className="dash-header-tools">{children}</div>}
    </div>
  );
}

/** A quiet pill for the header: "● As of 1 Dec 2026". */
export function HeaderPill({ children, live = false }: { children: ReactNode; live?: boolean }) {
  return (
    <span className="dash-pill">
      {live && <span className="dash-pill-dot" aria-hidden />}
      {children}
    </span>
  );
}

/** Tiles split evenly for the space the page has: 3 → 3, 4 → 2|4, 5 → 2|5, 6 → 2|3|6. */
export function KpiStrip({ children }: { children: ReactNode }) {
  return (
    <div className="dash-kpi-wrap">
      <div className="dash-kpis" data-n={Children.toArray(children).length}>
        {children}
      </div>
    </div>
  );
}

/**
 * One headline number: label and a grey icon square, the value, a short
 * baseline ("of 35 eligible"), and the full explanation as its tooltip.
 */
export function Kpi({
  label,
  value,
  baseline,
  tip,
  icon,
  href,
  meter,
  warm = false,
}: {
  label: string;
  value: ReactNode;
  baseline?: ReactNode;
  tip?: string;
  icon?: ReactNode;
  href?: string;
  /** 0–100: a slim meter under the value. */
  meter?: number;
  /** The number itself is the problem (e.g. nothing open). */
  warm?: boolean;
}) {
  const body = (
    <>
      <span className="dash-kpi-head">
        <span className="dash-kpi-label">{label}</span>
        {icon && (
          <span className="dash-kpi-icon" aria-hidden>
            {icon}
          </span>
        )}
      </span>
      <span className={`dash-kpi-value${warm ? " is-warm" : ""}`}>{value}</span>
      {meter !== undefined && (
        <span className="dash-kpi-meter" aria-hidden>
          <span style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </span>
      )}
      {baseline && <span className="dash-kpi-baseline">{baseline}</span>}
    </>
  );
  const props = { className: "dash-kpi", "data-tip": tip };
  return href ? (
    <Link href={href} {...props}>
      {body}
    </Link>
  ) : (
    <div {...props} tabIndex={tip ? 0 : undefined}>
      {body}
    </div>
  );
}

export interface DashFlag {
  label: string;
  tip: string;
}

function Flags({ flags }: { flags?: DashFlag[] }) {
  if (!flags || flags.length === 0) return null;
  return (
    <>
      {flags.map((flag) => (
        <span key={flag.label} className="dash-flag" data-tip={flag.tip} tabIndex={0}>
          ▲ {flag.label}
        </span>
      ))}
    </>
  );
}

/**
 * Steps of one flow (Eligible → Applied → Placed) as equal-height bars, each
 * as wide as its share of the first step, with the drop between steps. The
 * biggest drop is the warm one.
 */
export function StepFunnel({ steps }: { steps: { label: string; value: number }[] }) {
  const base = steps[0]?.value ?? 0;
  const drops = steps.slice(1).map((step, index) => {
    const previous = steps[index].value;
    return previous > 0 ? Math.round(((previous - step.value) / previous) * 100) : 0;
  });
  const worst = drops.length > 0 && base >= 5 ? drops.indexOf(Math.max(...drops)) : -1;
  return (
    <div className="dash-funnel" role="img" aria-label={steps.map((step) => `${step.label} ${step.value}`).join(", ")}>
      {steps.map((step, index) => {
        const share = base > 0 ? Math.round((step.value / base) * 100) : 0;
        return (
          <Fragment key={step.label}>
            {index > 0 && (
              // Its own row between two steps, under the bars' column.
              <div className="dash-funnel-gap">
                <span
                  className={`dash-funnel-drop${index - 1 === worst && drops[index - 1] > 0 ? " is-warm" : ""}`}
                  data-tip={`${drops[index - 1]}% of ${steps[index - 1].label.toLowerCase()} did not reach ${step.label.toLowerCase()}`}
                  tabIndex={0}
                >
                  −{drops[index - 1]}%
                </span>
              </div>
            )}
          <div className="dash-funnel-step">
            <span className="dash-funnel-label">{step.label}</span>
            <span className="dash-funnel-track">
              <span style={{ width: `${base > 0 ? Math.max(step.value > 0 ? 2 : 0, share) : 0}%` }} />
            </span>
            <span className="dash-funnel-value">
              {step.value}
              {index > 0 && <span className="dash-funnel-share">{share}%</span>}
            </span>
          </div>
          </Fragment>
        );
      })}
    </div>
  );
}

/** Label + number chips under a chart: the facts a reader would otherwise work out. */
export function FigureChips({ items }: { items: { label: string; value: ReactNode; tip?: string; warm?: boolean }[] }) {
  return (
    <div className="dash-chips">
      {items.map((item) => (
        <span
          key={item.label}
          className={`dash-chip${item.warm ? " is-warm" : ""}`}
          data-tip={item.tip}
          tabIndex={item.tip ? 0 : undefined}
        >
          <span className="dash-chip-label">{item.label}</span>
          <span className="dash-chip-value">{item.value}</span>
        </span>
      ))}
    </div>
  );
}

export interface ListRow {
  key: string;
  label: string;
  sub?: string;
  /** Bar length, on the list's own scale. */
  value: number;
  /** What the row shows on the right. */
  valueLabel: ReactNode;
  /** Muted figure after the value, e.g. a share. */
  aside?: ReactNode;
  tip?: string;
  href?: string;
  flags?: DashFlag[];
}

/**
 * A ranked list: name left, value right, a slim 3 px bar along the row's
 * bottom edge. With `reference`, a hairline marks it on every row's bar
 * (e.g. the institution's rate), and the bar of a flagged row turns warm.
 */
export function RankedList({
  rows,
  max,
  reference,
  keepOrder = false,
  actionLabel = "Open",
}: {
  rows: ListRow[];
  max?: number;
  reference?: { value: number; label: string };
  keepOrder?: boolean;
  actionLabel?: string;
}) {
  const ordered = keepOrder ? rows : [...rows].sort((a, b) => b.value - a.value);
  const scale = max ?? Math.max(1, ...ordered.map((row) => row.value));
  const at = (value: number) => `${Math.min(100, (value / scale) * 100)}%`;
  return (
    <div className="dash-list">
      {reference && (
        <div className="dash-list-ref">
          <span className="dash-list-ref-mark" aria-hidden /> {reference.label}
        </div>
      )}
      {ordered.map((row) => {
        const warm = (row.flags?.length ?? 0) > 0;
        return (
          <div key={row.key} className={`dash-list-row${warm ? " is-warm" : ""}`}>
            <span className="dash-list-name">
              <span className="dash-list-label">{row.label}</span>
              {row.sub && <span className="dash-list-sub">{row.sub}</span>}
            </span>
            <span className="dash-list-end">
              <Flags flags={row.flags} />
              <span className="dash-list-value" data-tip={row.tip} tabIndex={row.tip ? 0 : undefined}>
                {row.valueLabel}
              </span>
              {row.aside !== undefined && <span className="dash-list-aside">{row.aside}</span>}
              {row.href && (
                <Link href={row.href} className="dash-list-action">
                  {actionLabel}
                </Link>
              )}
            </span>
            <span className="dash-list-track" aria-hidden>
              <span style={{ width: at(row.value) }} />
              {reference && <span className="dash-list-ref-line" style={{ left: at(reference.value) }} />}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** A card for one view: title (+ ⓘ), optional headline figure, the view, an optional table twin. */
export function Panel({
  title,
  info,
  figure,
  tools,
  table,
  span,
  children,
}: {
  title: string;
  info?: string;
  /** The takeaway as a figure beside the title, e.g. "34%". */
  figure?: ReactNode;
  tools?: ReactNode;
  table?: ReactNode;
  /** Columns of the 12-column dashboard grid this panel takes from 960px up. */
  span?: 4 | 5 | 6 | 7 | 8 | 12;
  children: ReactNode;
}) {
  return (
    <section className="card dash-panel" data-span={span ?? 12}>
      <div className="dash-panel-head">
        <h2 className="dash-panel-title">
          {title}
          {info && <InfoTip text={info} />}
        </h2>
        {figure && <span className="dash-panel-figure">{figure}</span>}
        {tools}
      </div>
      {children}
      {table && (
        <details className="viz-table-toggle">
          <summary>Show as table</summary>
          <div className="table-wrap">{table}</div>
        </details>
      )}
    </section>
  );
}

/** The 12-column dashboard grid; panels pick their `span`. One column below 960px of page. */
export function DashGrid({ children, align = "stretch" }: { children: ReactNode; align?: "stretch" | "start" }) {
  // "start" when one panel is naturally short: stretched, it would be half empty.
  return (
    <div className="dash-grid-wrap">
      <div className="dash-grid" style={align === "start" ? { alignItems: "start" } : undefined}>
        {children}
      </div>
    </div>
  );
}

/** The page shell: wide on big screens (dashboards grow with the screen). */
export function DashPage({ children }: { children: ReactNode }) {
  return <div className="dash-page-wide">{children}</div>;
}
