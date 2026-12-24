import type { RankingResult } from "@/types/ranking";

import {
  analyzeProducts,
  type RankingCandidate,
} from "@/agents/analysis/agent";

import {
  assignDuplicateGroups,
  countDuplicates,
} from "@/agents/analysis/duplicate-detection";

import { compareProducts } from "@/agents/analysis/product-comparison";

import { rankProducts } from "@/lib/ranking/price-ranking";

export async function runRankingAgent(
  taskId: string,
  candidates: RankingCandidate[],
  limit = 10,
): Promise<RankingResult> {
  if (!taskId.trim()) {
    throw new Error("Ranking task ID is required.");
  }

  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error("Ranking limit must be a positive integer.");
  }

  const analysis = await analyzeProducts(candidates);

  const productsWithDuplicates = assignDuplicateGroups(analysis.products);

  const comparisons = compareProducts(productsWithDuplicates);

  const productPriceRanking = rankProducts(
    productsWithDuplicates,
    "product_price",
    limit,
  );

  const deliveredCostRanking = rankProducts(
    productsWithDuplicates,
    "delivered_cost",
    limit,
  );

  const duplicateCount = countDuplicates(analysis.products);

  const rankedCount = productPriceRanking.length + deliveredCostRanking.length;

  const status = analysis.conversionFailureCount > 0 ? "partial" : "completed";

  return {
    taskId,

    destination: "SO",
    currency: "USD",

    status,

    productPriceRanking,
    deliveredCostRanking,

    comparisons,

    exchangeRates: analysis.exchangeRates,

    totalAnalyzed: analysis.products.length,
    skippedCount: analysis.skippedCount,
    conversionFailureCount: analysis.conversionFailureCount,

    duplicateCount,
    rankedCount,

    createdAt: new Date().toISOString(),
  };
}
