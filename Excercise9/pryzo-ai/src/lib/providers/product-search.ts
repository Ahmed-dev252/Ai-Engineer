import { getMarket, type SearchMarketCode } from "@/lib/config/markets";

import { searchShopping, searchWeb } from "@/lib/providers/serper";

import {
  normalizeShoppingResults,
  normalizeOrganicResults,
} from "@/lib/providers/normalize-serper";

import type {
  NormalizedProduct,
  OrganicSearchResult,
  SearchMarketSummary,
} from "@/types/search";

function withNewCondition(query: string): string {
  if (/\bnew\b/i.test(query)) {
    return query;
  }

  return `${query} new`;
}

function getErrorMessage(reason: unknown): string {
  if (reason instanceof Error) {
    return reason.message;
  }

  return "An unknown search error occurred.";
}

interface ProductSearchOptions {
  query: string;

  markets: SearchMarketCode[];

  resultCount: number;

  includeOrganic: boolean;
}

export async function searchProductsAcrossMarkets(
  options: ProductSearchOptions,
) {
  const shoppingQuery = withNewCondition(options.query);

  const organicQuery = `${shoppingQuery} buy online price`;

  const marketResults = await Promise.all(
    options.markets.map(async (marketCode) => {
      const market = getMarket(marketCode);

      if (!market) {
        throw new Error(`Unsupported search market: ${marketCode}`);
      }

      const payload = {
        q: shoppingQuery,
        gl: market.code,
        hl: market.language,
        num: options.resultCount,
      };

      const organicPayload = {
        ...payload,
        q: organicQuery,
      };

      const shoppingPromise = searchShopping(payload);

      const organicPromise = options.includeOrganic
        ? searchWeb(organicPayload)
        : Promise.resolve(null);

      const [shoppingResponse, organicResponse] = await Promise.allSettled([
        shoppingPromise,
        organicPromise,
      ]);

      const errors: string[] = [];

      let products: NormalizedProduct[] = [];

      let organicResults: OrganicSearchResult[] = [];

      if (shoppingResponse.status === "fulfilled") {
        products = normalizeShoppingResults(shoppingResponse.value, market);
      } else {
        errors.push(`Shopping: ${getErrorMessage(shoppingResponse.reason)}`);
      }

      if (organicResponse.status === "fulfilled") {
        if (organicResponse.value) {
          organicResults = normalizeOrganicResults(
            organicResponse.value,
            market,
          );
        }
      } else {
        errors.push(`Organic: ${getErrorMessage(organicResponse.reason)}`);
      }

      const summary: SearchMarketSummary = {
        market: market.code,
        marketName: market.name,
        shoppingCount: products.length,
        organicCount: organicResults.length,
        shoppingSucceeded: shoppingResponse.status === "fulfilled",
        organicSucceeded:
          options.includeOrganic && organicResponse.status === "fulfilled",
        errors,
      };
      return {
        products,
        organicResults,
        summary,
      };
    }),
  );

  const products = marketResults.flatMap((result) => result.products);

  const organicResults = marketResults.flatMap(
    (result) => result.organicResults,
  );

  const marketSummary = marketResults.map((result) => result.summary);

  return {
    success: true as const,

    query: options.query,

    destination: "SO" as const,

    currency: "USD" as const,

    products,

    organicResults,

    marketSummary,

    generatedAt: new Date().toISOString(),
  };
}
