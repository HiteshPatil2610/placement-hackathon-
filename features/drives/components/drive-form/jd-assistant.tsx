"use client";

import { useRef, useState, useTransition } from "react";
import { FileText, Sparkles, Upload } from "lucide-react";
import { readJobDescriptionText } from "../../actions/read-job-description";
import type { JdReading, JdSuggestion } from "../../domain/jd-reader";
import { PdfTextError, pdfToText } from "../../utils/pdf-to-text";
import { JD_FIELD_LABELS, planJdSuggestion, type JdApplyContext } from "./apply-jd-suggestion";

/**
 * "Fill from a job description" at the top of the drive form. The admin
 * pastes a JD or picks a PDF (read in the browser), and gets suggestions,
 * each with the sentence it came from. "Use" fills that field of the form;
 * nothing is saved until the admin saves the drive.
 */
export function JdAssistant({
  context,
  onUse,
  disabled,
}: {
  context: JdApplyContext;
  onUse: (suggestion: JdSuggestion) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<JdReading | null>(null);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [isReading, startReading] = useTransition();
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function choosePdf(file: File | undefined) {
    if (!file) return;
    setError(null);
    setIsLoadingPdf(true);
    try {
      const pdf = await pdfToText(file);
      setText(pdf.text);
      setFileNote(`${file.name} · ${pdf.pages} page${pdf.pages === 1 ? "" : "s"} · text shown below, check it if you like`);
      read(pdf.text);
    } catch (caught) {
      setError(caught instanceof PdfTextError ? caught.message : "Could not read that PDF. Paste the text instead.");
    } finally {
      setIsLoadingPdf(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function read(source = text) {
    setError(null);
    startReading(async () => {
      const result = await readJobDescriptionText(source);
      if (!result.success) {
        setError(result.error);
        setReading(null);
        return;
      }
      setReading(result.reading);
      setUsed(new Set());
    });
  }

  const rows = (reading?.suggestions ?? []).map((suggestion) => ({ suggestion, plan: planJdSuggestion(suggestion, context) }));
  const usable = rows.filter((row) => row.plan.applicable && !used.has(row.suggestion.field));

  function use(suggestion: JdSuggestion) {
    onUse(suggestion);
    setUsed((current) => new Set(current).add(suggestion.field));
  }

  if (!open) {
    return (
      <div className="card jd-assistant-closed" style={{ marginBottom: 20 }}>
        <span className="icon-tile accent" aria-hidden>
          <Sparkles size={17} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ fontSize: 14, fontWeight: 500 }}>Fill from a job description</strong>
          <div className="text-muted" style={{ fontSize: 12 }}>
            Paste the JD or upload its PDF: skills, CGPA, backlogs, batches, branches, package and rounds are suggested for you to check.
          </div>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)} disabled={disabled}>
          Open
        </button>
      </div>
    );
  }

  const busy = isReading || isLoadingPdf || disabled;

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h3 className="section-title" style={{ margin: 0 }}>
          Fill from a job description
        </h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <p className="text-secondary" style={{ fontSize: 13, margin: "6px 0 12px" }}>
        Suggestions only: each shows where in the JD it came from, and fills the form when you press Use. Nothing is
        saved until you save the drive.
      </p>

      <div className="field" style={{ marginBottom: 8 }}>
        <label htmlFor="jd-assistant-text">Job description</label>
        <textarea
          id="jd-assistant-text"
          rows={6}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setFileNote(null);
          }}
          placeholder="Paste the full job description here: eligibility, skills, CTC and selection process."
          disabled={busy}
        />
        {fileNote && (
          <p className="text-muted" style={{ fontSize: 11, marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
            <FileText size={12} aria-hidden /> {fileNote}
          </p>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => read()} disabled={busy || text.trim().length < 20}>
          <Sparkles size={13} aria-hidden /> {isReading ? "Reading…" : "Read job description"}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInput.current?.click()} disabled={busy}>
          <Upload size={13} aria-hidden /> {isLoadingPdf ? "Opening PDF…" : "Upload PDF"}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => choosePdf(event.target.files?.[0])}
        />
      </div>

      {error && (
        <p role="alert" style={{ fontSize: 12, color: "var(--red)", marginTop: 8 }}>
          {error}
        </p>
      )}

      {reading && (
        <div style={{ marginTop: 16, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 13, fontWeight: 500 }}>
              {rows.length <= 1 ? "Nothing to suggest beyond the text itself" : `Found ${rows.length - 1} things in this JD`}
            </strong>
            {usable.length > 1 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={busy}
                onClick={() => usable.forEach((row) => use(row.suggestion))}
              >
                Use all ({usable.length})
              </button>
            )}
          </div>

          {reading.notices.map((notice) => (
            <p key={notice} className="jd-notice">
              {notice}
            </p>
          ))}

          <ul className="jd-suggestions">
            {rows.map(({ suggestion, plan }) => {
              const isUsed = used.has(suggestion.field);
              return (
                <li key={suggestion.field} className="jd-suggestion">
                  <div style={{ minWidth: 0 }}>
                    <div className="jd-suggestion-label">
                      {suggestion.field === "rounds" && context.role === "SUPER_ADMIN"
                        ? "Recruitment stages"
                        : JD_FIELD_LABELS[suggestion.field]}
                    </div>
                    <div className="jd-suggestion-value">{plan.display}</div>
                    {suggestion.source && <div className="jd-suggestion-source">From the JD: “{suggestion.source}”</div>}
                    {suggestion.note && <div className="jd-suggestion-note">{suggestion.note}</div>}
                    {plan.reason && <div className="jd-suggestion-note">{plan.reason}</div>}
                  </div>
                  {plan.applicable ? (
                    <button
                      type="button"
                      className={`btn btn-sm ${isUsed ? "btn-ghost" : "btn-outline"}`}
                      onClick={() => use(suggestion)}
                      disabled={busy || isUsed}
                      aria-label={`Use ${JD_FIELD_LABELS[suggestion.field]}`}
                    >
                      {isUsed ? "Used ✓" : "Use"}
                    </button>
                  ) : (
                    <span className="badge badge-gray">For info</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
