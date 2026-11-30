"use client";

import { useState } from "react";
import { EVIDENCE_KIND_LABELS } from "../domain/skill-lifecycle";
import type { VerificationRequest } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.1, department side: skill claims with linked evidence waiting
 * for a human decision. Verifying records who, how, how confident and until
 * when; rejecting needs a reason the student will see.
 */

type Decision = { outcome: "VERIFIED" | "REJECTED"; detail: string; at: Date };

export function VerificationQueue({ initial, reviewer }: { initial: VerificationRequest[]; reviewer: string }) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [confidence, setConfidence] = useState<Record<string, string>>({});
  const [validity, setValidity] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const pending = initial.filter((request) => !decisions[request.id]).length;

  function verify(request: VerificationRequest) {
    const months = Number(validity[request.id] ?? "12");
    const level = confidence[request.id] ?? "HIGH";
    const expires = new Date(Date.now() + months * 30 * 86_400_000);
    setDecisions({
      ...decisions,
      [request.id]: { outcome: "VERIFIED", detail: `${level.toLowerCase()} confidence · recheck by ${formatIst(expires)}`, at: new Date() },
    });
  }

  function reject(request: VerificationRequest) {
    const reason = reasons[request.id]?.trim();
    if (!reason) {
      setErrors({ ...errors, [request.id]: "Tell the student why, so they can add better evidence." });
      return;
    }
    setErrors({ ...errors, [request.id]: "" });
    setDecisions({ ...decisions, [request.id]: { outcome: "REJECTED", detail: reason, at: new Date() } });
  }

  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="on-navy" style={{ fontSize: 13 }}>
        {pending} claim{pending === 1 ? "" : "s"} waiting. Verified skills are what recruiters and skill-gap reports count;
        a self-reported skill is always shown as claimed.
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Skill</th>
              <th>Evidence</th>
              <th>Submitted</th>
              <th style={{ minWidth: 300 }}>Decision</th>
            </tr>
          </thead>
          <tbody>
            {initial.map((request) => {
              const decision = decisions[request.id];
              return (
                <tr key={request.id}>
                  <td>
                    {request.studentName}
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{request.rollNumber}</div>
                  </td>
                  <td><strong>{request.skillName}</strong></td>
                  <td>
                    <span className="badge badge-gray" style={{ fontSize: 11 }}>{EVIDENCE_KIND_LABELS[request.evidenceKind]}</span>
                    <div style={{ fontSize: 12, marginTop: 2 }}>{request.evidenceTitle}</div>
                  </td>
                  <td>{formatIst(request.submittedAt)}</td>
                  <td>
                    {decision ? (
                      <div style={{ fontSize: 12 }}>
                        <span className={`badge ${decision.outcome === "VERIFIED" ? "badge-green" : "badge-red"}`}>
                          {decision.outcome === "VERIFIED" ? "Verified" : "Not verified"}
                        </span>{" "}
                        by {reviewer} · {decision.detail}
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 6 }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <select className="input" style={{ width: "auto" }} value={confidence[request.id] ?? "HIGH"} onChange={(event) => setConfidence({ ...confidence, [request.id]: event.target.value })} aria-label="Confidence">
                            <option value="HIGH">High confidence</option>
                            <option value="MEDIUM">Medium confidence</option>
                            <option value="LOW">Low confidence</option>
                          </select>
                          <select className="input" style={{ width: "auto" }} value={validity[request.id] ?? "12"} onChange={(event) => setValidity({ ...validity, [request.id]: event.target.value })} aria-label="Valid for">
                            <option value="6">Valid 6 months</option>
                            <option value="12">Valid 12 months</option>
                            <option value="24">Valid 24 months</option>
                          </select>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => verify(request)}>Verify</button>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input className="input" placeholder="Reason if not verified" value={reasons[request.id] ?? ""} onChange={(event) => setReasons({ ...reasons, [request.id]: event.target.value })} aria-label="Reason" />
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => reject(request)}>Reject</button>
                        </div>
                        {errors[request.id] && <div role="alert" style={{ fontSize: 11, color: "var(--red)" }}>{errors[request.id]}</div>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
