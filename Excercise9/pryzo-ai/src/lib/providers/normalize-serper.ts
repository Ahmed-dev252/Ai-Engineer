import type {
  NormalizedProduct,
  OrganicSearchResult,
  ProductCondition,
} from "@/types/search";

import type { SearchMarketCode } from "@/lib/config/markets";

interface MarketInfo {
  code: SearchMarketCode;
  name: string;
  currency: string;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function getNumber(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN;

  return Number.isFinite(number) ? number : null;
}

function getSafeUrl(value: unknown): string | null {
  const text = getString(value);

  if (!text) return null;

  try {
    const url = new URL(text);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function parseAmount(raw: string): number | null {
  let value = raw.replace(/[^\d.,]/g, "");

  if (!value || !/\d/.test(value)) {
    return null;
  }

  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    // The last separator is treated as the decimal separator.
    const decimalSeparator = lastComma > lastDot ? "," : ".";

    const thousandsSeparator = decimalSeparator === "," ? "." : ",";

    value = value.split(thousandsSeparator).join("");

    if (decimalSeparator === ",") {
      value = value.replace(",", ".");
    }
  } else if (lastComma !== -1) {
    const decimals = value.length - lastComma - 1;

    value = decimals === 2 ? value.replace(",", ".") : value.replace(/,/g, "");
  } else if (lastDot !== -1) {
    const decimals = value.length - lastDot - 1;

    if (decimals === 3) {
      value = value.replace(/\./g, "");
    }
  }

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return amount;
}

function detectCurrency(raw: string, market: MarketInfo): string | null {
  const upper = raw.toUpperCase();

  if (upper.includes("US$") || /\bUSD\b/.test(upper)) {
    return "USD";
  }

  if (upper.includes("£") || /\bGBP\b/.test(upper)) {
    return "GBP";
  }

  if (upper.includes("€") || /\bEUR\b/.test(upper)) {
    return "EUR";
  }

  if (upper.includes("AED") || upper.includes("د.إ")) {
    return "AED";
  }

  if (upper.includes("RMB") || /\bCNY\b/.test(upper)) {
    return "CNY";
  }

  if (upper.includes("₹") || /\bINR\b/.test(upper)) {
    return "INR";
  }

  if (upper.includes("SAR") || upper.includes("﷼")) {
    return "SAR";
  }

  if (upper.includes("₺") || /\bTRY\b/.test(upper)) {
    return "TRY";
  }

  if (upper.includes("¥") || upper.includes("￥")) {
    if (market.code === "jp") return "JPY";
    if (market.code === "cn") return "CNY";
  }

  // The plain $ symbol is ambiguous.
  // We identify it as USD only for the US market.
  if (raw.includes("$") && market.code === "us") {
    return "USD";
  }

  return null;
}

function detectCondition(item: UnknownRecord): ProductCondition {
  const raw = [getString(item.condition), getString(item.secondHandCondition)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (raw.includes("refurbished")) {
    return "refurbished";
  }

  if (raw.includes("used") || raw.includes("second hand")) {
    return "used";
  }

  if (
    raw.includes("new") ||
    raw.includes("brand-new") ||
    raw.includes("brand new")
  ) {
    return "new";
  }

  return "unknown";
}

export function normalizeShoppingResults(
  raw: UnknownRecord,
  market: MarketInfo,
): NormalizedProduct[] {
  const entries = Array.isArray(raw.shopping)
    ? raw.shopping
    : Array.isArray(raw.shoppingResults)
      ? raw.shoppingResults
      : [];

  return entries.flatMap((entry) => {
    if (!isRecord(entry)) {
      return [];
    }

    const title = getString(entry.title);
    const productUrl = getSafeUrl(entry.link);

    if (!title || !productUrl) {
      return [];
    }

    const priceRaw = getString(entry.price);

    const price = priceRaw
      ? {
          raw: priceRaw,
          amount: parseAmount(priceRaw),
          currency: detectCurrency(priceRaw, market),
        }
      : {
          raw: null,
          amount: null,
          currency: null,
        };

    return [
      {
        title,

        seller: getString(entry.source),

        productUrl,

        imageUrl: getSafeUrl(entry.imageUrl ?? entry.thumbnail),

        price,

        shippingText: getString(entry.delivery),

        rating: getNumber(entry.rating),

        ratingCount: getNumber(entry.ratingCount ?? entry.reviews),

        productId: getString(entry.productId),

        position: getNumber(entry.position),

        market: market.code,

        marketName: market.name,

        condition: detectCondition(entry),

        source: "google-shopping" as const,
      },
    ];
  });
}

export function normalizeOrganicResults(
  raw: UnknownRecord,
  market: MarketInfo,
): OrganicSearchResult[] {
  const entries = Array.isArray(raw.organic) ? raw.organic : [];

  return entries.flatMap((entry) => {
    if (!isRecord(entry)) {
      return [];
    }

    const title = getString(entry.title);
    const link = getSafeUrl(entry.link);

    if (!title || !link) {
      return [];
    }

    return [
      {
        title,

        link,

        snippet: getString(entry.snippet),

        position: getNumber(entry.position),

        market: market.code,

        marketName: market.name,

        source: "google-search" as const,
      },
    ];
  });
}
