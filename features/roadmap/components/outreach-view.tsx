"use client";

import { useState } from "react";
import { resolveRecipients, type CompanyContact } from "../domain/outreach-recipients";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.10: company CRM and bulk mailing. Compose from an approved
 * template, preview the exact recipients (opted-out, bounced, suppressed and
 * duplicate addresses excluded, each with a reason) and the rendered email,
 * then confirm explicitly before anything is sent. Delivery and replies
 * arrive through verified provider webhooks.
 */

type Segment = CompanyContact["segment"];
const SEGMENTS: Segment[] = ["IT services", "Product", "Core engineering", "Fintech", "Analytics"];

interface Campaign { id: string; name: string; template: string; sentAt: Date; sent: number; delivered: number; bounced: number; replied: number; sentBy: string }

export function OutreachView({
  contacts,
  suppression,
  templates,
  initialCampaigns,
  replies,
  officer,
  eligible,
}: {
  contacts: CompanyContact[];
  suppression: string[];
  templates: { id: string; name: string; version: string; subject: string; body: string }[];
  initialCampaigns: Campaign[];
  replies: { company: string; from: string; at: Date; excerpt: string }[];
  officer: string;
  eligible: number;
}) {
  const [segments, setSegments] = useState<Segment[]>(["Product", "Fintech"]);
  const [templateId, setTemplateId] = useState(templates[0].id);
  const [step, setStep] = useState<"compose" | "confirm">("compose");
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const template = templates.find((item) => item.id === templateId)!;
  const campaignId = `camp-${campaigns.length + 23}`;
  const { recipients, excluded } = resolveRecipients(campaignId, contacts, segments, suppression);
  const first = recipients[0];
  const render = (text: string) =>
    text.replace(/{{name}}/g, first?.name ?? "{{name}}").replace(/{{company}}/g, first?.company ?? "{{company}}").replace(/{{eligible}}/g, String(eligible));

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card" style={{ display: "grid", gap: 10 }}>
          <h2 className="section-title" style={{ margin: 0 }}>New campaign</h2>
          <select className="input" value={templateId} onChange={(event) => { setTemplateId(event.target.value); setStep("compose"); }} aria-label="Template">
            {templates.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.version})</option>)}
          </select>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 12, marginBottom: 6 }}>Segments</legend>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {SEGMENTS.map((segment) => (
                <label key={segment} className={`badge ${segments.includes(segment) ? "badge-accent" : "badge-gray"}`} style={{ cursor: "pointer" }}>
                  <input type="checkbox" className="sr-only" checked={segments.includes(segment)} onChange={() => { setSegments(segments.includes(segment) ? segments.filter((s) => s !== segment) : [...segments, segment]); setStep("compose"); }} />
                  {segment}
                </label>
              ))}
            </div>
          </fieldset>
          <div style={{ fontSize: 13 }}>
            <strong>{recipients.length} recipient{recipients.length === 1 ? "" : "s"}</strong>
            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
              {recipients.map((recipient) => <li key={recipient.id}>{recipient.name}, {recipient.company} <span style={{ color: "var(--text-muted)" }}>&lt;{recipient.email}&gt;</span></li>)}
            </ul>
            {excluded.length > 0 && (
              <div style={{ marginTop: 6, fontSize: 12, color: "var(--text-secondary)" }}>
                Excluded: {excluded.map((item) => `${item.contact.company} (${item.reason.toLowerCase()})`).join(" · ")}
              </div>
            )}
          </div>
          {step === "compose" ? (
            <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} disabled={recipients.length === 0} onClick={() => setStep("confirm")}>
              Review &amp; confirm
            </button>
          ) : (
            <div role="alertdialog" aria-label="Confirm send" style={{ padding: 10, borderRadius: 10, background: "var(--amber-light)", fontSize: 13, display: "grid", gap: 8 }}>
              <span>Send “{template.subject}” to <strong>{recipients.length}</strong> people as Training &amp; Placement Cell? This cannot be unsent.</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setCampaigns([{ id: campaignId, name: template.name, template: `${template.name} ${template.version}`, sentAt: new Date(), sent: recipients.length, delivered: 0, bounced: 0, replied: 0, sentBy: officer }, ...campaigns]);
                    setStep("compose");
                  }}
                >
                  Confirm send (preview: nothing is emailed)
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep("compose")}>Back</button>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Email preview</h2>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>To: {first ? `${first.name} <${first.email}>` : "—"} · From: Training &amp; Placement Cell</div>
          <div style={{ fontSize: 14, fontWeight: 500, margin: "6px 0" }}>{render(template.subject)}</div>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, margin: 0, color: "var(--text-secondary)" }}>{render(template.body)}</pre>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 8 }}>Every email carries an unsubscribe link; opting out adds the address to the suppression list.</div>
        </section>
      </div>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Campaign</th><th>Sent</th><th>Delivered</th><th>Bounced</th><th>Replies</th></tr></thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <tr key={campaign.id}>
                    <td>{campaign.name}<div style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatIst(campaign.sentAt, true)} · {campaign.sentBy}</div></td>
                    <td>{campaign.sent}</td>
                    <td>{campaign.delivered || <span className="badge badge-gray">pending</span>}</td>
                    <td>{campaign.bounced}</td>
                    <td>{campaign.replied}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Latest replies</h2>
          {replies.map((reply) => (
            <div key={reply.from} className="activity-item">
              <span className="activity-dot" />
              <div style={{ flex: 1 }}>
                <strong>{reply.company}</strong> <span style={{ color: "var(--text-muted)" }}>{reply.from}</span>
                <div style={{ fontSize: 12 }}>“{reply.excerpt}”</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatIst(reply.at, true)}</div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
