import type {
  AnalyzedProduct,
  RankedProduct,
  RankingType,
} from "@/types/ranking";

function getRankingPrice(
  product: AnalyzedProduct,
  rankingType: RankingType,
): number | null {
  if (rankingType === "product_price") {
    return product.productPriceUSD;
  }

  return product.deliveredCostUSD;
}

function isEligible(
  product: AnalyzedProduct,
  rankingType: RankingType,
): boolean {
  if (product.verificationStatus !== "verified") {
    return false;
  }

  if (
    product.productPriceUSD === null ||
    !Number.isFinite(product.productPriceUSD) ||
    product.productPriceUSD <= 0
  ) {
    return false;
  }

  if (rankingType === "product_price") {
    return product.eligibleForPriceRanking;
  }

  return (
    product.eligibleForDeliveredRanking &&
    product.shipping.status === "verified" &&
    product.shippingPriceUSD !== null &&
    Number.isFinite(product.shippingPriceUSD) &&
    product.shippingPriceUSD >= 0 &&
    product.deliveredCostUSD !== null &&
    Number.isFinite(product.deliveredCostUSD) &&
    product.deliveredCostUSD > 0
  );
}

export function rankProducts(
  products: AnalyzedProduct[],
  rankingType: RankingType,
  limit = 10,
): RankedProduct[] {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error("Ranking limit must be a positive integer.");
  }

  const eligibleProducts = products.filter((product) =>
    isEligible(product, rankingType),
  );

  // Keep only the cheapest listing for each duplicate group.
  const bestByIdentity = new Map<string, AnalyzedProduct>();

  for (const product of eligibleProducts) {
    const identity = product.duplicateGroupId ?? product.productUrl;

    const existing = bestByIdentity.get(identity);

    if (!existing) {
      bestByIdentity.set(identity, product);
      continue;
    }

    const currentPrice = getRankingPrice(product, rankingType);

    const existingPrice = getRankingPrice(existing, rankingType);

    if (
      currentPrice !== null &&
      existingPrice !== null &&
      currentPrice < existingPrice
    ) {
      bestByIdentity.set(identity, product);
    }
  }

  const sorted = Array.from(bestByIdentity.values()).sort((a, b) => {
    const priceA = getRankingPrice(a, rankingType)!;
    const priceB = getRankingPrice(b, rankingType)!;

    return priceA - priceB || a.productUrl.localeCompare(b.productUrl);
  });

  return sorted.slice(0, limit).map((product, index) => ({
    rank: index + 1,

    productUrl: product.productUrl,
    title: product.title,
    seller: product.seller,
    market: product.market,

    productPriceUSD: product.productPriceUSD!,
    shippingPriceUSD: product.shippingPriceUSD,
    deliveredCostUSD: product.deliveredCostUSD,

    rankingType,

    shippingStatus: product.shipping.status,
  }));
}
