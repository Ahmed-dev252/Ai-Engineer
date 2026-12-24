export type VerificationStatus = "verified" | "needs_review" | "rejected";

export type IdentityStatus = "matched" | "possible_match" | "mismatch";

export type ConditionStatus = "new" | "non_new" | "unknown";

export type PriceStatus = "verified" | "needs_review" | "missing";

export type PriceComparison =
  "match" | "close" | "mismatch" | "currency_mismatch" | "unavailable";

export type AvailabilityStatus = "in_stock" | "out_of_stock" | "unknown";

export interface VerificationResult {
  verificationStatus: VerificationStatus;

  identityStatus: IdentityStatus;

  conditionStatus: ConditionStatus;

  priceStatus: PriceStatus;

  priceComparison: PriceComparison;

  availabilityStatus: AvailabilityStatus;

  confidence: number;

  candidatePrice: {
    amount: number | null;
    currency: string | null;
  };

  sourcePrice: {
    amount: number | null;
    currency: string | null;
  };

  priceDifferencePercent: number | null;

  eligibleForRanking: boolean;

  aiAssisted: boolean;

  reasons: string[];

  checkedAt: string;
}

export interface AiIdentityAssessment {
  sameProduct: boolean;

  confidence: number;

  reason: string;

  variantMismatch: boolean;
}
