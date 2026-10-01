import { z } from "zod";
import { MAX_BAN_COUNT } from "../domain/ban-policy";

/**
 * Inputs for the offer-rejection ban actions. Every schema is `.strict()`:
 * a field the action does not take — a count on an issue request, a
 * department id anywhere — is refused, not silently dropped, so a forged
 * payload fails loudly instead of appearing to work. Who acts, which
 * department they act for and the count a ban gets are always decided on the
 * server.
 */

const reason = z
  .string()
  .trim()
  .min(5, "Give a reason of at least 5 characters")
  .max(1000, "Reason too long");

const count = z
  .number({ invalid_type_error: "Enter a whole number" })
  .int("Enter a whole number")
  .min(0, "The count cannot be negative")
  .max(MAX_BAN_COUNT, `The count cannot be more than ${MAX_BAN_COUNT}`);

const id = z.string().trim().min(1).max(64);

/** Department admin: record that a student rejected an offer, and ban. */
export const issueBanSchema = z
  .object({
    placementId: id,
    reason,
    /**
     * The policy version the confirmation dialog showed. If the Super Admin
     * changed the policy since, issuance stops with POLICY_CHANGED.
     */
    policyVersion: z.number().int().min(1),
    /** Makes a retried request return the original result. */
    operationKey: z.string().trim().min(8).max(100),
  })
  .strict();
export type IssueBanInput = z.input<typeof issueBanSchema>;

/** Super Admin: change one ban's N. */
export const adjustBanSchema = z
  .object({
    banId: id,
    newTarget: count,
    reason,
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type AdjustBanInput = z.input<typeof adjustBanSchema>;

/** Super Admin: waive one ban. */
export const waiveBanSchema = z
  .object({
    banId: id,
    reason,
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type WaiveBanInput = z.input<typeof waiveBanSchema>;

/** Super Admin: the institution default for bans issued from now on. */
export const saveBanPolicySchema = z
  .object({
    count,
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type SaveBanPolicyInput = z.input<typeof saveBanPolicySchema>;
