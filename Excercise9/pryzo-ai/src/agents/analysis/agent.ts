import type { NormalizedProduct } from "@/types/search";

import type { VerificationResult } from "@/types/verification";

import type {
  AnalyzedProduct,
  ExchangeRateSnapshot,
  ShippingInformation,
} from "@/types/ranking";

import { convertCurrency } from "@/lib/currency/convert-currency";

import { calculateDeliveredCost } from "@/lib/ranking/normalize-price";

import { analyzeShipping, type ShippingEvidence } from "./shipping-analysis";

export interface RankingCandidate {
  product: NormalizedProduct;

  verification: VerificationResult;

  shippingEvidence?: ShippingEvidence[] | null;
}

export interface AnalysisSummary {
  products: AnalyzedProduct[];

  exchangeRates: ExchangeRateSnapshot[];

  skippedCount: number;

  conversionFailureCount: number;
}

interface ConvertedShipping {
  shipping: ShippingInformation;

  shippingPriceUSD: number;

  deliveredCostUSD: number | null;

  exchangeRate: ExchangeRateSnapshot;
}

interface CandidateAnalysis {
  product: AnalyzedProduct | null;

  exchangeRates: ExchangeRateSnapshot[];

  conversionFailureCount: number;
}

function isEligibleForAnalysis(verification: VerificationResult): boolean {
  return (
    verification.verificationStatus === "verified" &&
    verification.eligibleForRanking === true &&
    verification.identityStatus === "matched" &&
    verification.conditionStatus === "new" &&
    verification.priceStatus === "verified" &&
    verification.availabilityStatus === "in_stock"
  );
}

function getBrand(product: NormalizedProduct): string | null {
  const value = (
    product as NormalizedProduct & {
      brand?: unknown;
    }
  ).brand;

  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function convertShippingOptions(
  evidence: ShippingEvidence[],
  productPriceUSD: number,
): Promise<{
  shipping: ShippingInformation;
  shippingPriceUSD: number | null;
  deliveredCostUSD: number | null;
  exchangeRates: ExchangeRateSnapshot[];
  conversionFailureCount: number;
}> {
  const normalizedOptions = evidence
    .map((item) => analyzeShipping(item))
    .filter(
      (item) =>
        item.status !== "unknown" &&
        item.originalAmount !== null &&
        item.originalAmount !== undefined &&
        item.originalCurrency !== null &&
        item.originalCurrency !== undefined,
    );

  if (normalizedOptions.length === 0) {
    return {
      shipping: analyzeShipping(null),
      shippingPriceUSD: null,
      deliveredCostUSD: null,
      exchangeRates: [],
      conversionFailureCount: 0,
    };
  }

  const outcomes = await Promise.allSettled(
    normalizedOptions.map(async (item) => {
      const conversion = await convertCurrency(
        item.originalAmount!,
        item.originalCurrency!,
        "USD",
      );

      const shippingPriceUSD = conversion.convertedAmount;

      const deliveredCostUSD =
        item.status === "verified"
          ? calculateDeliveredCost(productPriceUSD, shippingPriceUSD)
          : null;

      return {
        shipping: {
          ...item,
          amount: shippingPriceUSD,
          currency: "USD" as const,
        },

        shippingPriceUSD,

        deliveredCostUSD,

        exchangeRate: conversion.exchangeRateSnapshot,
      };
    }),
  );

  const convertedOptions: ConvertedShipping[] = [];

  let conversionFailureCount = 0;

  for (const outcome of outcomes) {
    if (outcome.status === "fulfilled") {
      convertedOptions.push(outcome.value);
    } else {
      conversionFailureCount += 1;
    }
  }

  if (convertedOptions.length === 0) {
    return {
      shipping: analyzeShipping(null),
      shippingPriceUSD: null,
      deliveredCostUSD: null,
      exchangeRates: [],
      conversionFailureCount,
    };
  }

  // Prefer verified evidence over estimates.
  const verifiedOptions = convertedOptions.filter(
    (item) => item.shipping.status === "verified",
  );

  const eligibleOptions =
    verifiedOptions.length > 0
      ? verifiedOptions
      : convertedOptions.filter((item) => item.shipping.status === "estimated");

  eligibleOptions.sort(
    (a, b) =>
      a.shippingPriceUSD - b.shippingPriceUSD ||
      (a.shipping.sourceUrl ?? "").localeCompare(b.shipping.sourceUrl ?? ""),
  );

  const selected = eligibleOptions[0];

  if (!selected) {
    return {
      shipping: analyzeShipping(null),
      shippingPriceUSD: null,
      deliveredCostUSD: null,
      exchangeRates: [],
      conversionFailureCount,
    };
  }

  return {
    shipping: selected.shipping,

    shippingPriceUSD: selected.shippingPriceUSD,

    deliveredCostUSD: selected.deliveredCostUSD,

    exchangeRates: [selected.exchangeRate],

    conversionFailureCount,
  };
}

async function analyzeCandidate(
  candidate: RankingCandidate,
): Promise<CandidateAnalysis> {
  const { product, verification } = candidate;

  if (!isEligibleForAnalysis(verification)) {
    return {
      product: null,
      exchangeRates: [],
      conversionFailureCount: 0,
    };
  }

  const sourcePrice = verification.sourcePrice;

  if (
    sourcePrice.amount === null ||
    !Number.isFinite(sourcePrice.amount) ||
    sourcePrice.amount <= 0 ||
    !sourcePrice.currency
  ) {
    return {
      product: null,
      exchangeRates: [],
      conversionFailureCount: 1,
    };
  }

  let productConversion;

  try {
    productConversion = await convertCurrency(
      sourcePrice.amount,
      sourcePrice.currency,
      "USD",
    );
  } catch {
    return {
      product: null,
      exchangeRates: [],
      conversionFailureCount: 1,
    };
  }

  const shippingResult = await convertShippingOptions(
    candidate.shippingEvidence ?? [],
    productConversion.convertedAmount,
  );

  const analyzedProduct: AnalyzedProduct = {
    productUrl: product.productUrl,

    title: product.title,

    brand: getBrand(product),

    seller: product.seller ?? null,

    market: product.market,

    productPrice: {
      amount: productConversion.convertedAmount,
      currency: "USD",
    },

    originalProductPrice: {
      amount: sourcePrice.amount,
      currency: sourcePrice.currency.toUpperCase(),
    },

    shipping: shippingResult.shipping,

    productPriceUSD: productConversion.convertedAmount,

    shippingPriceUSD: shippingResult.shippingPriceUSD,

    deliveredCostUSD: shippingResult.deliveredCostUSD,

    eligibleForPriceRanking: true,

    eligibleForDeliveredRanking:
      shippingResult.shipping.status === "verified" &&
      shippingResult.shippingPriceUSD !== null &&
      shippingResult.deliveredCostUSD !== null,

    duplicateGroupId: null,

    verificationStatus: "verified",

    analyzedAt: new Date().toISOString(),
  };

  return {
    product: analyzedProduct,

    exchangeRates: [
      productConversion.exchangeRateSnapshot,
      ...shippingResult.exchangeRates,
    ],

    conversionFailureCount: shippingResult.conversionFailureCount,
  };
}

export async function analyzeProducts(
  candidates: RankingCandidate[],
): Promise<AnalysisSummary> {
  const results = await Promise.all(candidates.map(analyzeCandidate));

  const products = results
    .map((result) => result.product)
    .filter((product): product is AnalyzedProduct => product !== null);

  const exchangeRateMap = new Map<string, ExchangeRateSnapshot>();

  for (const result of results) {
    for (const rate of result.exchangeRates) {
      const key = [rate.base, rate.quote, rate.date ?? "identity"].join(":");

      exchangeRateMap.set(key, rate);
    }
  }

  const conversionFailureCount = results.reduce(
    (total, result) => total + result.conversionFailureCount,
    0,
  );

  return {
    products,

    exchangeRates: Array.from(exchangeRateMap.values()),

    skippedCount: Math.max(0, candidates.length - products.length),

    conversionFailureCount,
  };
}
