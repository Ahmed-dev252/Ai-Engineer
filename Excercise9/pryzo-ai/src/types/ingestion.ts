export type ExtractionSource = "json-ld" | "html" | "playwright" | "none";

export type IngestionStatus = "extracted" | "partial" | "blocked" | "failed";

export type ShippingEvidenceSource = "json-ld" | "html";

export interface ExtractedShippingOption {
  amount: number;
  currency: string;

  destination: "SO";

  status: "verified" | "estimated";

  evidenceSource: ShippingEvidenceSource;

  evidenceText: string;

  sourceUrl: string;

  fetchedAt: string;
}

export interface ExtractedProductFields {
  title: string | null;
  description: string | null;
  brand: string | null;

  sku: string | null;
  mpn: string | null;
  gtin: string | null;

  imageUrl: string | null;

  priceRaw: string | null;
  priceAmount: number | null;
  priceCurrency: string | null;

  availability: string | null;

  condition: "new" | "used" | "refurbished" | "unknown";
}

export interface ProductPageData extends ExtractedProductFields {
  sourceUrl: string;
  finalUrl: string;

  domain: string;

  httpStatus: number;

  robotsAllowed: boolean;

  extractionSource: ExtractionSource;

  // Shipping evidence explicitly extracted from this page.
  shippingOptions?: ExtractedShippingOption[];

  fetchedAt: string;
}

export interface IngestionResult {
  sourceUrl: string;

  status: IngestionStatus;

  data: ProductPageData | null;

  error: string | null;
}
