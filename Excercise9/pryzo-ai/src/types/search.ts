export type ProductCondition = "new" | "used" | "refurbished" | "unknown";

export interface NormalizedProduct {
  title: string;

  seller: string | null;

  productUrl: string;

  imageUrl: string | null;

  price: {
    raw: string | null;
    amount: number | null;
    currency: string | null;
  };

  shippingText: string | null;

  rating: number | null;

  ratingCount: number | null;

  productId: string | null;

  position: number | null;

  market: string;

  marketName: string;

  condition: ProductCondition;

  source: "google-shopping";
}

export interface OrganicSearchResult {
  title: string;

  link: string;

  snippet: string | null;

  position: number | null;

  market: string;

  marketName: string;

  source: "google-search";
}

export interface SearchMarketSummary {
  market: string;

  marketName: string;

  shoppingCount: number;

  organicCount: number;

  errors: string[];
}

export interface SearchMarketSummary {
  market: string;

  marketName: string;

  shoppingCount: number;

  organicCount: number;

  shoppingSucceeded: boolean;

  organicSucceeded: boolean | null;

  errors: string[];
}

export interface ProductSearchResponse {
  success: boolean;

  query: string;

  destination: "SO";

  currency: "USD";

  products: NormalizedProduct[];

  organicResults: OrganicSearchResult[];

  marketSummary: SearchMarketSummary[];

  generatedAt: string;
}
