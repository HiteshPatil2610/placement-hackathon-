import Link from "next/link";
import type { LabsSection } from "../labs";

/** The Labs page: each roadmap preview as a card, grouped by what it helps with. */
export function LabsHub({ sections }: { sections: LabsSection[] }) {
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gap: 24, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div>
        <h1 className="page-title" style={{ margin: 0 }}>Labs</h1>
        <p style={{ fontSize: 14, margin: "6px 0 0", maxWidth: 720 }}>
          Features on the way, to try out early. They run on sample data, and nothing you do in them is saved yet.
        </p>
      </div>
      {sections.map((section) => (
        <section key={section.title} style={{ display: "grid", gap: 12 }}>
          <h2 className="on-navy" style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{section.title}</h2>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))" }}>
            {section.items.map((item) => (
              <Link key={item.href} href={item.href} className="card labs-card" style={{ textDecoration: "none", color: "inherit", display: "grid", gap: 6 }}>
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15, fontWeight: 500, color: "var(--text-primary)" }}>{item.label}</strong>
                  <span className="badge badge-amber">Preview</span>
                </span>
                <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{item.blurb}</span>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Roadmap {item.roadmap} · Open →</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
