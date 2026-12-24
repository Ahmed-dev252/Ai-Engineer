export type RankingType = "product_price" | "delivered_cost";

export type RankingStatus = "pending" | "completed" | "partial" | "failed";

// All normalized money values must be USD.
export interface MoneyValue {
  amount: number;
  currency: "USD";
}

// Original source price is retained for audit purposes only.
export interface OriginalMoneyValue {
  amount: number;
  currency: string;
}

export interface ShippingInformation {
  // Normalized shipping amount in USD.
  amount: number | null;
  currency: "USD" | null;

  // Original source information, internal metadata.
  originalAmount?: number | null;
  originalCurrency?: string | null;

  destination: "SO";

  status: "verified" | "estimated" | "unknown";

  sourceUrl: string | null;
}

export interface ExchangeRateSnapshot {
  base: string;
  quote: "USD";
  rate: number;
  date: string | null;
  source: "frankfurter";
}

export interface AnalyzedProduct {
  productUrl: string;
  title: string;
  brand: string | null;
  seller: string | null;
  market: string;

  // Always USD.
  productPrice: MoneyValue;

  // Original price, for internal audit only.
  originalProductPrice?: OriginalMoneyValue;

  shipping: ShippingInformation;

  productPriceUSD: number | null;
  shippingPriceUSD: number | null;
  deliveredCostUSD: number | null;

  eligibleForPriceRanking: boolean;
  eligibleForDeliveredRanking: boolean;

  duplicateGroupId: string | null;
  verificationStatus: "verified";
  analyzedAt: string;
}

export interface RankedProduct {
  rank: number;
  productUrl: string;
  title: string;
  seller: string | null;
  market: string;

  productPriceUSD: number;
  shippingPriceUSD: number | null;
  deliveredCostUSD: number | null;

  rankingType: RankingType;

  shippingStatus: "verified" | "estimated" | "unknown";
}

export interface ProductComparison {
  groupId: string;
  title: string;
  listingCount: number;

  lowestPriceUSD: number;
  highestPriceUSD: number;
  potentialSavingsUSD: number;

  lowestPriceSeller: string | null;
  markets: string[];
}

export interface RankingResult {
  taskId: string;
  destination: "SO";

  // All ranking prices are USD.
  currency: "USD";

  status: RankingStatus;

  productPriceRanking: RankedProduct[];
  deliveredCostRanking: RankedProduct[];
  comparisons: ProductComparison[];

  // Internal exchange-rate audit metadata.
  exchangeRates: ExchangeRateSnapshot[];

  totalAnalyzed: number;
  skippedCount: number;
  conversionFailureCount: number;

  duplicateCount: number;
  rankedCount: number;

  createdAt: string;
}
