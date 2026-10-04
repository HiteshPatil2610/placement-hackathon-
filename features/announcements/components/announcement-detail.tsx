import Link from "next/link";
import type { NotificationPriority } from "@prisma/client";
import { PRIORITY_PRESENTATION } from "@/features/notifications/utils/notification-priority";
import type { AnnouncementRow } from "../queries/get-announcements";
import { batchLabel } from "@/features/students/utils/batch";
import { renderAnnouncementContent } from "../domain/render-rich-text";
import SafeLink from "@/components/shared/safe-link";

/**
 * One announcement, read in full. The content supports a small, safe rich-text
 * syntax (bold, bullet lists, links) — see `render-rich-text.tsx` for why it
 * is never raw HTML.
 */
export function AnnouncementDetail({
  announcement,
  backHref,
}: {
  announcement: AnnouncementRow;
  backHref: string;
}) {
  const presentation = PRIORITY_PRESENTATION[announcement.priority as NotificationPriority];
  const when = announcement.publishAt ?? announcement.createdAt;

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <Link href={backHref} className="btn btn-ghost btn-sm" style={{ marginBottom: 12 }}>
        ← Back to announcements
      </Link>

      <article className="card">
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className={`badge ${presentation.badgeClass}`}>{presentation.label}</span>
          <span className="text-muted" style={{ fontSize: 11 }}>
            {announcement.departmentCode ?? "Institution-wide"}
            {announcement.batchYears.length > 0 && ` · Batch ${announcement.batchYears.map(batchLabel).join(", ")}`}
          </span>
          {announcement.status !== "PUBLISHED" && (
            <span className="badge badge-gray">{announcement.status.toLowerCase()}</span>
          )}
        </div>

        <h1 style={{ fontSize: 20, fontWeight: 500, letterSpacing: '-0.02em', margin: "10px 0 4px" }}>
          {announcement.title}
        </h1>
        <div className="text-muted" style={{ fontSize: 12, marginBottom: 16 }}>
          {announcement.authorName} ·{" "}
          {new Date(when).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          })}
          {announcement.expiresAt &&
            ` · hidden after ${new Date(announcement.expiresAt).toLocaleDateString("en-IN")}`}
          {announcement.editedAt &&
            ` · edited ${new Date(announcement.editedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            })}`}
        </div>

        <div style={{ fontSize: 14, lineHeight: 1.7, color: "var(--text-primary)" }}>
          {renderAnnouncementContent(announcement.content)}
        </div>

        {announcement.attachmentUrl && announcement.attachmentName && (
          <p style={{ marginTop: 16 }}>
            {/* SEC-001: an attachment that is not http(s) is never linked. */}
            <SafeLink
              href={announcement.attachmentUrl}
              className="btn btn-outline btn-sm"
              style={{ color: undefined }}
              fallback={null}
            >
              📎 {announcement.attachmentName}
            </SafeLink>
          </p>
        )}
      </article>
    </div>
  );
}
