import { z } from 'zod';

export const multiplierSchema = z.string().trim().regex(/^(?:[1-9](?:\.\d{1,2})?|10(?:\.0{1,2})?)$/,
  'Enter a multiplier from 1 to 10 with at most two decimal places.');
export const amountSchema = z.string().trim().regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/,
  'Enter annual INR CTC in LPA, with at most two decimal places.').refine(v => !/^0(?:\.0{1,2})?$/.test(v), 'Package must be greater than zero.');
export const savePackagePolicySchema = z.object({
  enabled: z.boolean(), multiplier: multiplierSchema,
  expectedVersion: z.number().int().positive(), reason: z.string().trim().min(3).max(2000),
}).strict();
export const confirmPackageSchema = z.object({
  kind: z.enum(['DRIVE', 'PLACEMENT']), id: z.string().cuid(),
  amount: amountSchema, basis: z.string().trim().min(3).max(2000),
  annualInrCtc: z.literal(true),
}).strict();
