/**
 * Company outreach recipients (roadmap 3.10).
 *
 * The recipient list for a campaign is resolved, then previewed, before
 * anything is sent: contacts in the chosen segments, minus anyone who opted
 * out, bounced hard or is on the suppression list, each address once. The
 * idempotency key is derived from the campaign and the address, so a retry
 * can never send the same email twice.
 *
 * Pure.
 */

export interface CompanyContact {
  id: string;
  company: string;
  name: string;
  email: string;
  segment: "IT services" | "Product" | "Core engineering" | "Fintech" | "Analytics";
  optedOut: boolean;
  hardBounced: boolean;
}

export interface ResolvedRecipients {
  recipients: (CompanyContact & { idempotencyKey: string })[];
  excluded: { contact: CompanyContact; reason: "Opted out" | "Hard bounce" | "Suppression list" | "Duplicate address" }[];
}

export function resolveRecipients(
  campaignId: string,
  contacts: CompanyContact[],
  segments: CompanyContact["segment"][],
  suppression: string[]
): ResolvedRecipients {
  const suppressed = new Set(suppression.map((email) => email.trim().toLowerCase()));
  const seen = new Set<string>();
  const recipients: ResolvedRecipients["recipients"] = [];
  const excluded: ResolvedRecipients["excluded"] = [];

  for (const contact of contacts) {
    if (!segments.includes(contact.segment)) continue;
    const email = contact.email.trim().toLowerCase();
    if (contact.optedOut) excluded.push({ contact, reason: "Opted out" });
    else if (contact.hardBounced) excluded.push({ contact, reason: "Hard bounce" });
    else if (suppressed.has(email)) excluded.push({ contact, reason: "Suppression list" });
    else if (seen.has(email)) excluded.push({ contact, reason: "Duplicate address" });
    else {
      seen.add(email);
      recipients.push({ ...contact, idempotencyKey: `${campaignId}:${email}` });
    }
  }
  return { recipients, excluded };
}
