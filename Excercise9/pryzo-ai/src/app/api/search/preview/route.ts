import { NextResponse } from "next/server";

import { DEFAULT_SEARCH_MARKETS } from "@/lib/config/markets";

import { SearchPreviewSchema } from "@/schemas/search.schema";

import { searchProductsAcrossMarkets } from "@/lib/providers/product-search";

export async function POST(request: Request) {
  // This preview endpoint is only for local development.
  // Production search will use an authenticated workflow later.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Search preview is not available in production.",
      },
      { status: 404 },
    );
  }

  // Check Serper configuration.
  if (!process.env.SERPER_API_KEY?.trim()) {
    return NextResponse.json(
      {
        success: false,
        message: "SERPER_API_KEY is not configured.",
      },
      { status: 503 },
    );
  }

  // Read JSON body.
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid JSON request body.",
      },
      { status: 400 },
    );
  }

  // Validate input.
  const validation = SearchPreviewSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Search validation failed.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const input = validation.data;

  const markets = input.markets ?? DEFAULT_SEARCH_MARKETS;

  try {
    const result = await searchProductsAcrossMarkets({
      query: input.query,

      markets,

      resultCount: input.resultCount,

      includeOrganic: input.includeOrganic,
    });

    const allMarketsFailed = result.marketSummary.every(
      (market) => !market.shoppingSucceeded && market.organicSucceeded !== true,
    );

    return NextResponse.json(result, {
      status: allMarketsFailed ? 502 : 200,
    });
  } catch (error) {
    console.error(
      "[PRYZO SEARCH ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Product search failed.",
      },
      { status: 500 },
    );
  }
}
