import { describe, expect, it } from "vitest";

import { assignDuplicateGroups, countDuplicates } from "./duplicate-detection";

import type { AnalyzedProduct } from "@/types/ranking";

const baseProduct: AnalyzedProduct = {
  productUrl: "https://store-a.com/product",
  title: "Apple iPhone 16 128GB",
  brand: "Apple",
  seller: "Store A",
  market: "us",

  productPrice: {
    amount: 600,
    currency: "USD",
  },

  shipping: {
    amount: null,
    currency: null,
    destination: "SO",
    status: "unknown",
    sourceUrl: null,
  },

  productPriceUSD: 600,
  shippingPriceUSD: null,
  deliveredCostUSD: null,

  eligibleForPriceRanking: true,
  eligibleForDeliveredRanking: false,

  duplicateGroupId: null,
  verificationStatus: "verified",
  analyzedAt: new Date().toISOString(),
};

describe("Duplicate Detection Agent", () => {
  it("detects matching product listings", () => {
    const products: AnalyzedProduct[] = [
      baseProduct,
      {
        ...baseProduct,
        productUrl: "https://store-b.com/product",
        seller: "Store B",
      },
    ];

    const result = assignDuplicateGroups(products);

    expect(result[0].duplicateGroupId).not.toBeNull();

    expect(result[0].duplicateGroupId).toBe(result[1].duplicateGroupId);
  });

  it("does not group different variants", () => {
    const products: AnalyzedProduct[] = [
      baseProduct,
      {
        ...baseProduct,
        title: "Apple iPhone 16 256GB",
      },
    ];

    const result = assignDuplicateGroups(products);

    expect(result[0].duplicateGroupId).toBeNull();
    expect(result[1].duplicateGroupId).toBeNull();
  });

  it("counts duplicate listings", () => {
    const products: AnalyzedProduct[] = [
      baseProduct,
      {
        ...baseProduct,
        productUrl: "https://store-b.com/product",
      },
      {
        ...baseProduct,
        productUrl: "https://store-c.com/product",
        title: "Samsung Galaxy S25",
        brand: "Samsung",
      },
    ];

    expect(countDuplicates(products)).toBe(1);
  });
});
