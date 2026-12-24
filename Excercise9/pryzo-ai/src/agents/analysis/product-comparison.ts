import type { AnalyzedProduct, ProductComparison } from "@/types/ranking";

export function compareProducts(
  products: AnalyzedProduct[],
): ProductComparison[] {
  const groups = new Map<string, AnalyzedProduct[]>();

  for (const product of products) {
    if (!product.duplicateGroupId) {
      continue;
    }

    const group = groups.get(product.duplicateGroupId) ?? [];

    group.push(product);

    groups.set(product.duplicateGroupId, group);
  }

  const comparisons: ProductComparison[] = [];

  for (const [groupId, group] of groups.entries()) {
    if (group.length < 2) {
      continue;
    }

    const sorted = [...group].sort((a, b) => {
      return (
        (a.productPriceUSD ?? Number.MAX_VALUE) -
        (b.productPriceUSD ?? Number.MAX_VALUE)
      );
    });

    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];

    if (lowest.productPriceUSD === null || highest.productPriceUSD === null) {
      continue;
    }

    const markets = Array.from(new Set(group.map((item) => item.market)));

    comparisons.push({
      groupId,
      title: lowest.title,
      listingCount: group.length,

      lowestPriceUSD: lowest.productPriceUSD,
      highestPriceUSD: highest.productPriceUSD,

      potentialSavingsUSD:
        Math.round(
          (highest.productPriceUSD - lowest.productPriceUSD + Number.EPSILON) *
            100,
        ) / 100,

      lowestPriceSeller: lowest.seller,
      markets,
    });
  }

  return comparisons.sort(
    (a, b) => b.potentialSavingsUSD - a.potentialSavingsUSD,
  );
}
