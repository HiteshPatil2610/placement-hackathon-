"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Search, X } from "lucide-react";
import { formatBatch } from "@/features/students/utils/batch";
import {
  getPromotionRound,
  runPromotionRound,
  type PromotionRoundResult,
  type RoundCandidate,
  type RoundOutcome,
} from "../actions/promote-applications";
import { ROUND_BATCH_SIZE } from "../domain/stage-promotion";
import {
  EMPTY_PROMOTION_DETAILS,
  PromotionDetailsForm,
  type PromotionDetailsFormValue,
} from "./promotion-details-form";

/**
 * The promotion card: one round of the drive's recruitment, at one stage.
 *
 *   1. Details for the students who go through (optional).
 *   2. The applicants still in progress AT this stage — only them. Tick who
 *      goes through; everyone left unticked is marked not selected.
 *   3. Review, and at the Offer stage an explicit acknowledgement that the
 *      ticked students are placed permanently (and that everyone else still
 *      in progress in the drive is marked not selected).
 *   4. Run, in batches, with progress; then every success and failure.
 *
 * The card decides nothing: the server loads the round, and re-checks every
 * applicant in every batch.
 */

type Step = "select" | "review" | "running" | "done";
type Round = Extract<PromotionRoundResult, { success: true }>;

const chunk = <T,>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, index * size + size));

export function PromotionRoundCard({ driveId, onClose }: { driveId: string; onClose: () => void }) {
  const router = useRouter();
  const [round, setRound] = useState<Round | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<Step>("select");
  const [details, setDetails] = useState<PromotionDetailsFormValue>(EMPTY_PROMOTION_DETAILS);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [runError, setRunError] = useState<string | null>(null);

  const load = useCallback(
    async (fromStageId?: string) => {
      setLoading(true);
      setLoadError(null);
      const response = await getPromotionRound({ driveId, fromStageId });
      setLoading(false);
      if (!response.success) {
        setLoadError(response.error);
        return;
      }
      setRound(response);
      setSelected(new Set());
      setSearch("");
      setAcknowledged(false);
      setStep("select");
    },
    [driveId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const candidates = useMemo(() => round?.candidates ?? [], [round]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return candidates;
    return candidates.filter(
      (candidate) =>
        candidate.name.toLowerCase().includes(term) || (candidate.rollNumber ?? "").toLowerCase().includes(term)
    );
  }, [candidates, search]);

  const final = round?.final ?? false;
  const toPromote = candidates.filter((candidate) => selected.has(candidate.applicationId));
  const notPromoted = candidates.filter((candidate) => !selected.has(candidate.applicationId));
  const others = final ? round?.others ?? [] : [];
  const rejectCount = notPromoted.length + others.length;
  const allVisibleSelected = visible.length > 0 && visible.every((candidate) => selected.has(candidate.applicationId));
  const running = step === "running";

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleVisible(checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const candidate of visible) {
        if (checked) next.add(candidate.applicationId);
        else next.delete(candidate.applicationId);
      }
      return next;
    });
  }

  async function run() {
    if (!round?.from) return;
    setStep("running");
    setRunError(null);
    setOutcomes([]);

    const promoteBatches = chunk(toPromote.map((candidate) => candidate.applicationId), ROUND_BATCH_SIZE);
    const rejectBatches = chunk(
      [...notPromoted, ...others].map((candidate) => candidate.applicationId),
      ROUND_BATCH_SIZE
    );
    const total = toPromote.length + rejectCount;
    setProgress({ done: 0, total });
    const versions = new Map(
      [...candidates, ...others].map((candidate) => [candidate.applicationId, candidate.transitionVersion])
    );

    const collected: RoundOutcome[] = [];
    let promotionId: string | undefined;
    const common = {
      driveId,
      fromStageId: round.from.id,
      final,
      confirmFinal: final ? acknowledged : undefined,
      note: details.note.trim() || undefined,
    };

    // Promotions first; the not-selected only once every promotion batch has
    // been answered, so nobody is rejected because a request failed.
    const jobs = [
      ...promoteBatches.map((ids) => ({ promoteIds: ids, rejectIds: [] as string[] })),
      ...rejectBatches.map((ids) => ({ promoteIds: [] as string[], rejectIds: ids })),
    ];
    for (const [index, job] of jobs.entries()) {
      const firstPromote = index === 0 && job.promoteIds.length > 0;
      const response = await runPromotionRound({
        ...common,
        ...job,
        expectedVersions: Object.fromEntries(
          [...job.promoteIds, ...job.rejectIds].map((id) => [id, versions.get(id) ?? 0])
        ),
        promotionId,
        details: firstPromote
          ? {
              scheduledAt: details.scheduledAt,
              venue: details.venue,
              meetingLink: details.meetingLink,
              message: details.message,
              attachmentUrl: details.attachmentUrl,
              attachmentName: details.attachmentName,
            }
          : undefined,
      });
      if (!response.success) {
        if (collected.length === 0 && response.fieldErrors && Object.keys(response.fieldErrors).length > 0) {
          // Nothing moved: back to the form with the problems marked.
          setFieldErrors(response.fieldErrors);
          setRunError(response.error);
          setStep("select");
          return;
        }
        setRunError(`${response.error} The round stopped; what is listed below has already been done.`);
        break;
      }
      promotionId = response.promotionId ?? promotionId;
      collected.push(...response.outcomes);
      setOutcomes([...collected]);
      setProgress({ done: collected.length, total });
    }

    setStep("done");
    router.refresh();
  }

  const ok = outcomes.filter((outcome) => outcome.ok);
  const failed = outcomes.filter((outcome) => !outcome.ok);

  return (
    <section
      className="card"
      aria-label="Promotion round"
      style={{ display: "grid", gap: 16, borderColor: "var(--accent)", boxShadow: "inset 0 0 0 1px var(--accent)" }}
    >
      {/* Head: the round */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 6 }}>
          <h3 className="section-title" style={{ margin: 0, fontSize: 17 }}>
            {final ? "Final selection" : "Promote students"}
          </h3>
          {round?.from && round.to && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
              <label className="sr-only" htmlFor="round-from">
                Round
              </label>
              <select
                id="round-from"
                value={round.from.id}
                disabled={running || step === "done" || loading}
                onChange={(event) => void load(event.target.value)}
                style={{ padding: "5px 8px", fontSize: 13, borderRadius: 8, border: "1px solid var(--field-border)" }}
              >
                {round.stages
                  .filter((stage) => stage.inProgress > 0)
                  .map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name} ({stage.inProgress} in progress)
                    </option>
                  ))}
              </select>
              <ArrowRight size={15} aria-label="to" />
              <strong>{final ? `Selected at ${round.to.name}` : round.to.name}</strong>
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
          disabled={running || uploading}
          aria-label="Close the promotion card"
        >
          <X size={15} aria-hidden /> Close
        </button>
      </div>

      {loading && <div className="skeleton" style={{ height: 120, borderRadius: 10 }} aria-label="Loading the round" />}
      {loadError && (
        <div role="alert" style={{ fontSize: 13, color: "var(--red)" }}>
          {loadError}{" "}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {!loading && round && !round.from && (
        <div className="text-secondary" style={{ fontSize: 13 }}>
          No applicant is in progress in this drive — there is nobody to promote.
        </div>
      )}

      {!loading && round?.from && round.to && step === "select" && (
        <>
          {runError && (
            <div role="alert" style={{ fontSize: 13, color: "var(--red)" }}>
              {runError}
            </div>
          )}

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              {final ? "Details for the selected students" : `Details for the students going to ${round.to.name}`}{" "}
              <span className="text-muted" style={{ fontWeight: 400 }}>
                (optional — shown to them)
              </span>
            </div>
            <PromotionDetailsForm
              value={details}
              onChange={setDetails}
              fieldErrors={fieldErrors}
              onFieldError={(field, message) =>
                setFieldErrors((current) => {
                  const next = { ...current };
                  if (message) next[field] = message;
                  else delete next[field];
                  return next;
                })
              }
              uploading={uploading}
              setUploading={setUploading}
            />
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                Applicants at {round.from.name}{" "}
                <span className="text-muted" style={{ fontWeight: 400 }}>
                  — tick who {final ? "is selected" : `goes through to ${round.to.name}`}
                </span>
              </div>
              <div style={{ position: "relative" }}>
                <Search
                  size={13}
                  aria-hidden
                  style={{ position: "absolute", left: 9, top: 9, color: "var(--text-muted)" }}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or roll number…"
                  aria-label="Search applicants in this round"
                  style={{
                    padding: "6px 10px 6px 28px",
                    fontSize: 12.5,
                    borderRadius: 8,
                    border: "1px solid var(--field-border)",
                    width: 230,
                  }}
                />
              </div>
            </div>

            <div className="table-wrap" style={{ maxHeight: 360, overflowY: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        aria-label="Select everyone shown"
                        checked={allVisibleSelected}
                        disabled={visible.length === 0}
                        onChange={(event) => toggleVisible(event.target.checked)}
                      />
                    </th>
                    <th>Student</th>
                    <th>Roll number</th>
                    <th>Batch</th>
                    <th>CGPA</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((candidate) => (
                    <CandidateRow
                      key={candidate.applicationId}
                      candidate={candidate}
                      checked={selected.has(candidate.applicationId)}
                      onToggle={() => toggle(candidate.applicationId)}
                    />
                  ))}
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-muted" style={{ textAlign: "center", fontSize: 12.5 }}>
                        No applicant matches “{search}”.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              paddingTop: 12,
              borderTop: "1px solid var(--border)",
            }}
          >
            <div style={{ fontSize: 13 }}>
              <strong>{toPromote.length}</strong> {final ? "to be selected" : `to ${round.to.name}`} ·{" "}
              <strong>{rejectCount}</strong> will be marked not selected
              {others.length > 0 && (
                <span className="text-muted"> (incl. {others.length} still in earlier rounds)</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={uploading || toPromote.length + rejectCount === 0}
              onClick={() => {
                setRunError(null);
                setAcknowledged(false);
                setStep("review");
              }}
            >
              Review round →
            </button>
          </div>
        </>
      )}

      {round?.from && round.to && step === "review" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 13, display: "grid", gap: 6 }}>
            <div>
              {final ? (
                <>
                  <strong>{toPromote.length}</strong> student{toPromote.length === 1 ? "" : "s"} will be{" "}
                  <strong>selected</strong> at {round.to.name}.
                </>
              ) : (
                <>
                  <strong>{toPromote.length}</strong> student{toPromote.length === 1 ? "" : "s"} move from{" "}
                  {round.from.name} to <strong>{round.to.name}</strong> and stay in progress.
                </>
              )}
            </div>
            <div>
              <strong>{rejectCount}</strong> will be marked <strong>not selected</strong>
              {final
                ? " — everyone else still in progress in this drive."
                : ` — everyone at ${round.from.name} you did not tick.`}
            </div>
            <div className="text-muted">Every student is notified. The details go to the students who move on.</div>
          </div>

          {final && toPromote.length > 0 && (
            <div
              role="alert"
              style={{
                display: "grid",
                gap: 8,
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--amber-light)",
                color: "var(--amber)",
                fontSize: 13,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                <AlertTriangle size={16} aria-hidden /> Selecting places these students permanently
              </div>
              <div style={{ color: "var(--text-primary)" }}>
                Each one gets a placement at this company, which excludes them from future drives. A
                selection cannot be undone here — only by revoking the placement.
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 140, overflowY: "auto", color: "var(--text-primary)" }}>
                {toPromote.map((candidate) => (
                  <li key={candidate.applicationId}>
                    {candidate.name}
                    {candidate.rollNumber ? ` (${candidate.rollNumber})` : ""}
                  </li>
                ))}
              </ul>
              <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--text-primary)" }}>
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                />
                I understand these {toPromote.length} students will be placed permanently.
              </label>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep("select")}>
              ← Back
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={final && toPromote.length > 0 && !acknowledged}
              onClick={() => void run()}
            >
              {final ? "Confirm final selection" : `Promote ${toPromote.length} & close the round`}
            </button>
          </div>
        </div>
      )}

      {step === "running" && (
        <div role="status" style={{ display: "grid", gap: 8, fontSize: 13 }}>
          <div>
            Processing {progress.done} of {progress.total}… Please keep this page open.
          </div>
          <div className="progress-track" style={{ height: 6, borderRadius: 999, background: "var(--surface-1)" }}>
            <div
              className="progress-fill"
              style={{
                height: "100%",
                borderRadius: 999,
                background: "var(--accent)",
                width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {step === "done" && (
        <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
          {runError && (
            <div role="alert" style={{ color: "var(--red)" }}>
              {runError}
            </div>
          )}
          <div>
            <strong>{ok.filter((outcome) => outcome.action === "PROMOTE").length}</strong> promoted ·{" "}
            {final && (
              <>
                <strong>{ok.filter((outcome) => outcome.action === "SELECT").length}</strong> selected ·{" "}
              </>
            )}
            <strong>{ok.filter((outcome) => outcome.action === "REJECT").length}</strong> marked not selected
            {failed.length > 0 && (
              <>
                {" "}
                · <strong>{failed.length}</strong> could not be changed
              </>
            )}
          </div>
          {failed.length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, maxHeight: 160, overflowY: "auto" }}>
              {failed.map((outcome) => (
                <li key={`${outcome.action}-${outcome.applicationId}`}>
                  {outcome.studentName}
                  {outcome.rollNumber ? ` (${outcome.rollNumber})` : ""}
                  <span className="text-muted"> — {outcome.error}</span>
                </li>
              ))}
            </ul>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function CandidateRow({
  candidate,
  checked,
  onToggle,
}: {
  candidate: RoundCandidate;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <tr onClick={onToggle} style={{ cursor: "pointer", background: checked ? "var(--accent-light)" : undefined }}>
      <td onClick={(event) => event.stopPropagation()}>
        <input type="checkbox" aria-label={`Select ${candidate.name}`} checked={checked} onChange={onToggle} />
      </td>
      <td style={{ fontWeight: 600 }}>{candidate.name}</td>
      <td className="text-secondary">{candidate.rollNumber ?? "—"}</td>
      <td>{formatBatch(candidate.expectedPassoutYear)}</td>
      <td>{candidate.cgpa !== null ? candidate.cgpa.toFixed(2) : "N/A"}</td>
    </tr>
  );
}
