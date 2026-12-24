import { z } from "zod";

export const AiIdentityAssessmentSchema = z.object({
  sameProduct: z.boolean(),

  confidence: z.number().min(0).max(1),

  reason: z.string().max(500),

  variantMismatch: z.boolean(),
});

export const VerificationResultSchema = z.object({
  verificationStatus: z.enum(["verified", "needs_review", "rejected"]),

  identityStatus: z.enum(["matched", "possible_match", "mismatch"]),

  conditionStatus: z.enum(["new", "non_new", "unknown"]),

  priceStatus: z.enum(["verified", "needs_review", "missing"]),

  priceComparison: z.enum([
    "match",
    "close",
    "mismatch",
    "currency_mismatch",
    "unavailable",
  ]),

  availabilityStatus: z.enum(["in_stock", "out_of_stock", "unknown"]),

  confidence: z.number().min(0).max(1),

  candidatePrice: z.object({
    amount: z.number().positive().nullable(),
    currency: z.string().length(3).nullable(),
  }),

  sourcePrice: z.object({
    amount: z.number().positive().nullable(),
    currency: z.string().length(3).nullable(),
  }),

  priceDifferencePercent: z.number().nonnegative().nullable(),

  eligibleForRanking: z.boolean(),

  aiAssisted: z.boolean(),

  reasons: z.array(z.string().max(500)).max(20),

  checkedAt: z.string().datetime(),
});

export type VerificationResultInput = z.infer<typeof VerificationResultSchema>;
