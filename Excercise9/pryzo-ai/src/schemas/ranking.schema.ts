import { z } from "zod";

const rankedProductSchema = z.object({
  rank: z.number().int().positive(),

  productUrl: z.string().url(),
  title: z.string().min(1),
  seller: z.string().nullable(),
  market: z.string(),

  productPriceUSD: z.number().positive(),
  shippingPriceUSD: z.number().nonnegative().nullable(),
  deliveredCostUSD: z.number().positive().nullable(),

  rankingType: z.enum(["product_price", "delivered_cost"]),

  shippingStatus: z.enum(["verified", "estimated", "unknown"]),
});

const comparisonSchema = z.object({
  groupId: z.string(),
  title: z.string(),
  listingCount: z.number().int().positive(),

  lowestPriceUSD: z.number().nonnegative(),
  highestPriceUSD: z.number().nonnegative(),
  potentialSavingsUSD: z.number().nonnegative(),

  lowestPriceSeller: z.string().nullable(),
  markets: z.array(z.string()),
});

const exchangeRateSchema = z.object({
  base: z.string().length(3),
  quote: z.literal("USD"),
  rate: z.number().positive(),
  date: z.string().nullable(),
  source: z.literal("frankfurter"),
});

export const rankingResultSchema = z.object({
  taskId: z.string().min(1),

  destination: z.literal("SO"),
  currency: z.literal("USD"),

  status: z.enum(["pending", "completed", "partial", "failed"]),

  productPriceRanking: z.array(rankedProductSchema),
  deliveredCostRanking: z.array(rankedProductSchema),

  comparisons: z.array(comparisonSchema),
  exchangeRates: z.array(exchangeRateSchema),

  totalAnalyzed: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  conversionFailureCount: z.number().int().nonnegative(),

  duplicateCount: z.number().int().nonnegative(),
  rankedCount: z.number().int().nonnegative(),

  createdAt: z.string().datetime(),
});
