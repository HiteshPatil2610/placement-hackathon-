import Link from "next/link";
import type { ActionItem, ActionPriority } from "../domain/action-items";

const BADGE: Record<ActionPriority, { className: string; label: string }> = {
  URGENT: { className: "badge-red", label: "Urgent" },
  HIGH: { className: "badge-amber", label: "Soon" },
  NORMAL: { className: "badge-gray", label: "To do" },
};

/**
 * What needs the viewer's attention, most urgent first.
 *
 * The items are computed from current state on every render (see
 * `action-items.ts`), so this panel only ever lists things still open. When
 * there is nothing, it says so — an empty panel is good news, and a blank one
 * would look broken.
 */
export function ActionRequiredPanel({
  items,
  emptyMessage = "Nothing needs your attention right now.",
}: {
  items: ActionItem[];
  emptyMessage?: string;
}) {
  return (
    <section className="card" aria-label="Action required" style={{ marginBottom: 24 }}>
      <div className="dash-section-head">
        <h2 className="section-title" style={{ margin: 0 }}>
          Action required
        </h2>
        <span className={`badge ${items.length > 0 ? "badge-gold" : "badge-gray"}`}>
          {items.length} item{items.length === 1 ? "" : "s"}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
          ✓ {emptyMessage}
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="list-row"
                style={{
                  justifyContent: "flex-start",
                  alignItems: "flex-start",
                  borderLeft:
                    item.priority === "URGENT"
                      ? "3px solid var(--red)"
                      : item.priority === "HIGH"
                        ? "3px solid var(--amber)"
                        : "1px solid var(--border)",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                <span className={`badge ${BADGE[item.priority].className}`}>
                  {BADGE[item.priority].label}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="list-row-title" style={{ display: "block" }}>{item.title}</span>
                  <span className="list-row-meta" style={{ display: "block" }}>
                    {item.detail}
                  </span>
                </span>
                <span className="text-muted" style={{ fontSize: 13, alignSelf: "center" }}>
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
