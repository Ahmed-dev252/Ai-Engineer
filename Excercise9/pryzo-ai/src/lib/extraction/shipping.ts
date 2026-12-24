import { load, type CheerioAPI } from "cheerio";

import type { ExtractedShippingOption } from "@/types/ingestion";

type UnknownRecord = Record<string, unknown>;

const CURRENCY_PATTERN =
  /(US\$|USD|EUR|GBP|AED|CNY|RMB|INR|SAR|JPY|AUD|CAD|€|£|₹)\s*([0-9][\d,.]*)|([0-9][\d,.]*)\s*(US\$|USD|EUR|GBP|AED|CNY|RMB|INR|SAR|JPY|AUD|CAD|€|£|₹)/i;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

function getText(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function getMoneyAmount(value: unknown): number | null {
  const raw = getText(value);

  if (!raw) return null;

  let normalized = raw.replace(/\s/g, "");

  const lastComma = normalized.lastIndexOf(",");
  const lastDot = normalized.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";

    const thousandsSeparator = decimalSeparator === "," ? "." : ",";

    normalized = normalized.split(thousandsSeparator).join("");

    if (decimalSeparator === ",") {
      normalized = normalized.replace(",", ".");
    }
  } else if (lastComma !== -1) {
    const decimals = normalized.length - lastComma - 1;

    normalized =
      decimals > 0 && decimals <= 2
        ? normalized.replace(",", ".")
        : normalized.replace(/,/g, "");
  } else if (lastDot !== -1) {
    const decimals = normalized.length - lastDot - 1;

    if (decimals === 3) {
      normalized = normalized.replace(/\./g, "");
    }
  }

  const amount = Number(normalized);

  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function normalizeCurrency(value: unknown): string | null {
  const raw = getText(value);

  if (!raw) return null;

  const normalized = raw.toUpperCase();

  const supported: Record<string, string> = {
    US$: "USD",
    USD: "USD",
    EUR: "EUR",
    "€": "EUR",
    GBP: "GBP",
    "£": "GBP",
    AED: "AED",
    CNY: "CNY",
    RMB: "CNY",
    INR: "INR",
    "₹": "INR",
    SAR: "SAR",
    JPY: "JPY",
    AUD: "AUD",
    CAD: "CAD",
  };

  return supported[normalized] ?? null;
}

function isSomaliaCountry(value: unknown): boolean {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase().replace(/\/+$/, "");

    return (
      normalized === "so" ||
      normalized === "som" ||
      normalized === "somalia" ||
      normalized.endsWith("/so") ||
      normalized.endsWith("#so")
    );
  }

  if (!isRecord(value)) {
    return false;
  }

  return (
    isSomaliaCountry(value.identifier) ||
    isSomaliaCountry(value.name) ||
    isSomaliaCountry(value["@id"])
  );
}

function hasSomaliaDestination(destination: unknown): boolean {
  return asArray(destination).some((region) => {
    if (isSomaliaCountry(region)) {
      return true;
    }

    if (!isRecord(region)) {
      return false;
    }

    return isSomaliaCountry(region.addressCountry);
  });
}

function getSafeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    if (url.username || url.password) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function collectProductNodes(
  value: unknown,
  output: UnknownRecord[],
  depth = 0,
): void {
  if (depth > 12) return;

  if (Array.isArray(value)) {
    for (const item of value) {
      collectProductNodes(item, output, depth + 1);
    }

    return;
  }

  if (!isRecord(value)) return;

  const types = asArray(value["@type"]);

  const isProduct = types.some((item) => {
    if (typeof item !== "string") return false;

    const type = item.toLowerCase().split(/[\/#]/).pop();

    return type === "product";
  });

  if (isProduct) {
    output.push(value);
  }

  for (const child of Object.values(value)) {
    if (Array.isArray(child) || isRecord(child)) {
      collectProductNodes(child, output, depth + 1);
    }
  }
}

function collectOffers(
  value: unknown,
  output: UnknownRecord[],
  depth = 0,
): void {
  if (depth > 10) return;

  if (Array.isArray(value)) {
    for (const item of value) {
      collectOffers(item, output, depth + 1);
    }

    return;
  }

  if (!isRecord(value)) return;

  if (value.shippingDetails !== undefined) {
    output.push(value);
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === "shippingDetails") continue;

    if (Array.isArray(child) || isRecord(child)) {
      collectOffers(child, output, depth + 1);
    }
  }
}

function createOption(
  amount: number,
  currency: string,
  evidenceSource: "json-ld" | "html",
  status: "verified" | "estimated",
  evidenceText: string,
  sourceUrl: string,
  fetchedAt: string,
): ExtractedShippingOption {
  return {
    amount,
    currency,
    destination: "SO",
    status,
    evidenceSource,
    evidenceText: evidenceText.slice(0, 500),
    sourceUrl,
    fetchedAt,
  };
}

function extractJsonLdShipping(
  $: CheerioAPI,
  sourceUrl: string,
  fetchedAt: string,
): ExtractedShippingOption[] {
  const productNodes: UnknownRecord[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).contents().text();

    if (!raw.trim()) return;

    try {
      collectProductNodes(JSON.parse(raw), productNodes);
    } catch {
      // Ignore malformed JSON-LD.
    }
  });

  const safeSourceUrl = getSafeHttpUrl(sourceUrl);

  if (!safeSourceUrl) return [];

  const results: ExtractedShippingOption[] = [];

  for (const product of productNodes) {
    const offers: UnknownRecord[] = [];

    collectOffers(product.offers, offers);

    for (const offer of offers) {
      for (const detailValue of asArray(offer.shippingDetails)) {
        if (!isRecord(detailValue)) continue;

        const detail = detailValue;

        if (!hasSomaliaDestination(detail.shippingDestination)) {
          continue;
        }

        const rateValue = detail.shippingRate;

        const rate = isRecord(rateValue) ? rateValue : null;

        const rawAmount = rate
          ? (rate.value ?? rate.amount ?? rate.price)
          : rateValue;

        const amount = getMoneyAmount(rawAmount);

        const currency = normalizeCurrency(
          rate?.currency ??
            rate?.priceCurrency ??
            detail.shippingRateCurrency ??
            offer.priceCurrency,
        );

        if (amount === null || !currency) {
          continue;
        }

        results.push(
          createOption(
            amount,
            currency,
            "json-ld",
            "verified",
            "Schema.org OfferShippingDetails with explicit Somalia destination.",
            safeSourceUrl,
            fetchedAt,
          ),
        );
      }
    }
  }

  return results;
}

function parseHtmlShippingMoney(value: string): {
  amount: number;
  currency: string;
} | null {
  const match = value.match(CURRENCY_PATTERN);

  if (!match) return null;

  const token = match[1] ?? match[4];

  const rawAmount = match[2] ?? match[3];

  const amount = getMoneyAmount(rawAmount);

  const currency = normalizeCurrency(token);

  if (amount === null || !currency) {
    return null;
  }

  return {
    amount,
    currency,
  };
}

function extractHtmlShipping(
  html: string,
  sourceUrl: string,
  fetchedAt: string,
): ExtractedShippingOption[] {
  const safeSourceUrl = getSafeHttpUrl(sourceUrl);

  if (!safeSourceUrl) return [];

  const $ = load(html);

  const results: ExtractedShippingOption[] = [];

  $("p, li, td, span, div").each((_, element) => {
    const text = $(element).text().replace(/\s+/g, " ").trim();

    if (
      !text ||
      text.length > 500 ||
      !/\b(shipping|delivery)\b/i.test(text) ||
      !/\bsomalia\b/i.test(text)
    ) {
      return;
    }

    if (
      /\b(do not ship|does not ship|cannot ship|not available|unavailable|no delivery)\b/i.test(
        text,
      )
    ) {
      return;
    }

    const destinationIndex = text.toLowerCase().indexOf("somalia");

    const afterDestination = text.slice(
      destinationIndex + "somalia".length,
      destinationIndex + 180,
    );

    let amount: number;
    let currency: string;

    if (/\bfree\s+(shipping|delivery)\b/i.test(text)) {
      // Zero is unambiguous across currencies.
      amount = 0;
      currency = "USD";
    } else {
      const money = parseHtmlShippingMoney(afterDestination);

      // Ambiguous symbols such as "$25" are not accepted.
      if (!money) return;

      amount = money.amount;
      currency = money.currency;
    }

    results.push(
      createOption(
        amount,
        currency,
        "html",
        "estimated",
        text,
        safeSourceUrl,
        fetchedAt,
      ),
    );
  });

  return results;
}

export function extractShippingOptions(
  html: string,
  sourceUrl: string,
  fetchedAt = new Date().toISOString(),
): ExtractedShippingOption[] {
  const $ = load(html);

  const structured = extractJsonLdShipping($, sourceUrl, fetchedAt);

  const visibleText = extractHtmlShipping(html, sourceUrl, fetchedAt);

  const unique = new Map<string, ExtractedShippingOption>();

  for (const option of [...structured, ...visibleText]) {
    const key = [
      option.evidenceSource,
      option.status,
      option.amount,
      option.currency,
      option.destination,
      option.sourceUrl,
    ].join(":");

    unique.set(key, option);
  }

  return Array.from(unique.values()).slice(0, 12);
}
