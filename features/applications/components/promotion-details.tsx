import { CalendarClock, Link2, MapPin, Paperclip } from "lucide-react";
import SafeLink from "@/components/shared/safe-link";
import { formatPromotionTime } from "../domain/stage-promotion";

/**
 * The details sent with a promotion to a recruitment stage, as both the admin
 * (in the stage history) and the promoted student (on My Applications) see
 * them. Links go through `SafeLink`: the meeting link must be http(s), and the
 * attachment is a private file reference the file route authorizes.
 */

export interface PromotionDetailsView {
  message: string | null;
  scheduledAt: Date | string | null;
  venue: string | null;
  meetingLink: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
}

export function PromotionDetails({
  details,
  title,
}: {
  details: PromotionDetailsView;
  /** A heading, e.g. "Details for Technical Interview". */
  title?: string;
}) {
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6 };
  return (
    <div
      style={{
        display: "grid",
        gap: 6,
        padding: "10px 12px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: "var(--surface-2)",
        fontSize: 12.5,
        color: "var(--text-primary)",
      }}
    >
      {title && <div style={{ fontWeight: 600, fontSize: 12.5 }}>{title}</div>}
      {details.scheduledAt && (
        <div style={row}>
          <CalendarClock size={14} aria-hidden style={{ color: "var(--text-muted)" }} />
          <span>
            <span className="sr-only">When: </span>
            {formatPromotionTime(new Date(details.scheduledAt))}
          </span>
        </div>
      )}
      {details.venue && (
        <div style={row}>
          <MapPin size={14} aria-hidden style={{ color: "var(--text-muted)" }} />
          <span>
            <span className="sr-only">Where: </span>
            {details.venue}
          </span>
        </div>
      )}
      {details.meetingLink && (
        <div style={row}>
          <Link2 size={14} aria-hidden style={{ color: "var(--text-muted)" }} />
          <SafeLink href={details.meetingLink} fallback={null}>
            Join meeting
          </SafeLink>
        </div>
      )}
      {details.message && (
        <div className="text-secondary" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
          {details.message}
        </div>
      )}
      {details.attachmentUrl && details.attachmentName && (
        <div style={row}>
          <Paperclip size={14} aria-hidden style={{ color: "var(--text-muted)" }} />
          <SafeLink href={details.attachmentUrl} fallback={null}>
            {details.attachmentName}
          </SafeLink>
        </div>
      )}
    </div>
  );
}
