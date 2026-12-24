import { describe, expect, it } from "vitest";

import { rankProducts } from "./price-ranking";

import type { AnalyzedProduct } from "@/types/ranking";

const productA: AnalyzedProduct = {
  productUrl: "https://store-a.com/product",
  title: "Product A",
  brand: "Apple",
  seller: "Store A",
  market: "us",

  productPrice: {
    amount: 600,
    currency: "USD",
  },

  shipping: {
    amount: 80,
    currency: "USD",
    destination: "SO",
    status: "verified",
    sourceUrl: "https://store-a.com/shipping",
  },

  productPriceUSD: 600,
  shippingPriceUSD: 80,
  deliveredCostUSD: 680,

  eligibleForPriceRanking: true,
  eligibleForDeliveredRanking: true,

  duplicateGroupId: null,
  verificationStatus: "verified",
  analyzedAt: new Date().toISOString(),
};

const productB: AnalyzedProduct = {
  ...productA,

  productUrl: "https://store-b.com/product",
  title: "Product B",
  seller: "Store B",
  market: "uk",

  productPrice: {
    amount: 500,
    currency: "USD",
  },

  shipping: {
    amount: null,
    currency: null,
    destination: "SO",
    status: "unknown",
    sourceUrl: null,
  },

  productPriceUSD: 500,
  shippingPriceUSD: null,
  deliveredCostUSD: null,

  eligibleForPriceRanking: true,
  eligibleForDeliveredRanking: false,
};

describe("Pryzo AI Ranking Engine", () => {
  it("ranks the cheapest product first", () => {
    const result = rankProducts([productA, productB], "product_price");

    expect(result[0].title).toBe("Product B");
    expect(result[0].rank).toBe(1);
  });

  it("includes unknown shipping in Product Price ranking", () => {
    const result = rankProducts([productA, productB], "product_price");

    expect(result).toHaveLength(2);
  });

  it("excludes unknown shipping from Delivered Cost ranking", () => {
    const result = rankProducts([productA, productB], "delivered_cost");

    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Product A");
  });

  it("excludes estimated shipping from Delivered Cost ranking", () => {
    const estimatedProduct: AnalyzedProduct = {
      ...productA,

      productUrl: "https://store-c.com/product",
      title: "Product C",

      shipping: {
        amount: 50,
        currency: "USD",
        destination: "SO",
        status: "estimated",
        sourceUrl: null,
      },

      shippingPriceUSD: 50,
      deliveredCostUSD: 650,

      eligibleForDeliveredRanking: true,
    };

    const result = rankProducts([estimatedProduct, productA], "delivered_cost");

    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Product A");
  });

  it("does not rank the same duplicate group twice", () => {
    const duplicateA: AnalyzedProduct = {
      ...productA,
      duplicateGroupId: "same-product",
      productPriceUSD: 600,
    };

    const duplicateB: AnalyzedProduct = {
      ...productA,
      productUrl: "https://store-b.com/product",
      seller: "Store B",
      duplicateGroupId: "same-product",
      productPriceUSD: 550,
    };

    const result = rankProducts([duplicateA, duplicateB], "product_price");

    expect(result).toHaveLength(1);
    expect(result[0].seller).toBe("Store B");
  });

  it("rejects an invalid ranking limit", () => {
    expect(() => rankProducts([productA], "product_price", 0)).toThrow(
      "Ranking limit must be a positive integer.",
    );
  });
});
