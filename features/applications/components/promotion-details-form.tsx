"use client";

import { useRef } from "react";
import { Paperclip, X } from "lucide-react";
import { uploadStageAttachment } from "../actions/promote-applications";
import DateTimePicker from "@/components/ui/date-time-picker";

/**
 * The details an admin can send with a promotion: when, where, a meeting or
 * test link, instructions and a file. All optional. Validated again on the
 * server (`promotionDetailsSchema`); errors come back per field.
 */

export interface PromotionDetailsFormValue {
  scheduledAt: string;
  venue: string;
  meetingLink: string;
  message: string;
  attachmentUrl: string;
  attachmentName: string;
  note: string;
}

export const EMPTY_PROMOTION_DETAILS: PromotionDetailsFormValue = {
  scheduledAt: "",
  venue: "",
  meetingLink: "",
  message: "",
  attachmentUrl: "",
  attachmentName: "",
  note: "",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  fontSize: 13,
  borderRadius: 8,
  border: "1px solid var(--field-border)",
  background: "var(--surface-2)",
  color: "var(--text-primary)",
};

const labelStyle: React.CSSProperties = { display: "block", fontSize: 12, fontWeight: 500, marginBottom: 4 };

function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" style={{ fontSize: 11.5, color: "var(--red)", marginTop: 4 }}>
      {children}
    </div>
  );
}

export function PromotionDetailsForm({
  value,
  onChange,
  fieldErrors,
  onFieldError,
  uploading,
  setUploading,
  disabled,
}: {
  value: PromotionDetailsFormValue;
  onChange: (next: PromotionDetailsFormValue) => void;
  fieldErrors: Record<string, string>;
  onFieldError: (field: string, message: string) => void;
  uploading: boolean;
  setUploading: (uploading: boolean) => void;
  disabled?: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof PromotionDetailsFormValue>(key: K, next: PromotionDetailsFormValue[K]) => {
    onChange({ ...value, [key]: next });
    if (fieldErrors[key]) onFieldError(key, "");
  };

  async function attach(file: File) {
    setUploading(true);
    onFieldError("attachmentUrl", "");
    const data = new FormData();
    data.append("file", file);
    const response = await uploadStageAttachment(data);
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
    if (!response.success) {
      onFieldError("attachmentUrl", response.error);
      return;
    }
    onChange({ ...value, attachmentUrl: response.url, attachmentName: response.name });
  }

  return (
    <fieldset disabled={disabled} style={{ border: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12 }}>
        <div>
          <label style={labelStyle} htmlFor="promo-when">
            Date &amp; time
          </label>
          <DateTimePicker
            id="promo-when"
            value={value.scheduledAt}
            onChange={(next) => set("scheduledAt", next)}
          />
          {fieldErrors.scheduledAt && <FieldError>{fieldErrors.scheduledAt}</FieldError>}
        </div>
        <div>
          <label style={labelStyle} htmlFor="promo-venue">
            Venue / mode
          </label>
          <input
            id="promo-venue"
            style={inputStyle}
            maxLength={200}
            placeholder="e.g. Seminar Hall B, or Online"
            value={value.venue}
            onChange={(event) => set("venue", event.target.value)}
            aria-invalid={Boolean(fieldErrors.venue)}
          />
          {fieldErrors.venue && <FieldError>{fieldErrors.venue}</FieldError>}
        </div>
        <div>
          <label style={labelStyle} htmlFor="promo-link">
            Meeting / test link
          </label>
          <input
            id="promo-link"
            type="url"
            inputMode="url"
            style={inputStyle}
            maxLength={500}
            placeholder="https://…"
            value={value.meetingLink}
            onChange={(event) => set("meetingLink", event.target.value)}
            aria-invalid={Boolean(fieldErrors.meetingLink)}
          />
          {fieldErrors.meetingLink && <FieldError>{fieldErrors.meetingLink}</FieldError>}
        </div>
      </div>
      <div>
        <label style={labelStyle} htmlFor="promo-message">
          Message / instructions
        </label>
        <textarea
          id="promo-message"
          rows={3}
          maxLength={2000}
          style={{ ...inputStyle, resize: "vertical" }}
          placeholder="What students should bring, how to prepare, reporting time…"
          value={value.message}
          onChange={(event) => set("message", event.target.value)}
          aria-invalid={Boolean(fieldErrors.message)}
        />
        {fieldErrors.message && <FieldError>{fieldErrors.message}</FieldError>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 12 }}>
        <div>
          <span style={labelStyle}>Attachment</span>
          {value.attachmentUrl ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <Paperclip size={14} aria-hidden />
              {value.attachmentName}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChange({ ...value, attachmentUrl: "", attachmentName: "" })}
                aria-label="Remove attachment"
              >
                <X size={14} aria-hidden /> Remove
              </button>
            </div>
          ) : (
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              disabled={uploading || disabled}
              aria-label="Attach a PDF or image"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void attach(file);
              }}
              style={{ fontSize: 12 }}
            />
          )}
          <div className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>
            {uploading
              ? "Uploading…"
              : "PDF or image, up to 5MB. Only the promoted students and your department's admins can open it."}
          </div>
          {fieldErrors.attachmentUrl && <FieldError>{fieldErrors.attachmentUrl}</FieldError>}
        </div>
        <div>
          <label style={labelStyle} htmlFor="promo-note">
            Internal note <span className="text-muted" style={{ fontWeight: 400 }}>(admins only)</span>
          </label>
          <input
            id="promo-note"
            style={inputStyle}
            maxLength={500}
            value={value.note}
            onChange={(event) => set("note", event.target.value)}
          />
        </div>
      </div>
    </fieldset>
  );
}
