import { load } from "cheerio";

import type { ExtractedProductFields } from "@/types/ingestion";

function getNumber(value: string | null): number | null {
  if (!value) return null;

  const amount = Number(value.trim().replace(/,/g, ""));

  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function getMeta(
  $: ReturnType<typeof load>,
  selectors: string[],
): string | null {
  for (const selector of selectors) {
    const value = $(selector).first().attr("content");

    if (value?.trim()) {
      return value.trim();
    }
  }

  return null;
}

function getItemprop($: ReturnType<typeof load>, name: string): string | null {
  const element = $(`[itemprop="${name}"]`).first();

  if (!element.length) return null;

  return (
    element.attr("content")?.trim() ||
    element.attr("value")?.trim() ||
    element.attr("href")?.trim() ||
    element.attr("src")?.trim() ||
    element.text().trim() ||
    null
  );
}

function getAbsoluteHttpUrl(
  value: string | null,
  baseUrl: string,
): string | null {
  if (!value) return null;

  try {
    const url = new URL(value, baseUrl);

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

function normalizeCondition(
  value: string | null,
): ExtractedProductFields["condition"] {
  const normalized = value?.toLowerCase() ?? "";

  if (normalized.includes("refurbished")) {
    return "refurbished";
  }

  if (normalized.includes("used") || normalized.includes("second hand")) {
    return "used";
  }

  if (normalized.includes("newcondition") || normalized === "new") {
    return "new";
  }

  return "unknown";
}

export function extractHtmlProduct(
  html: string,
  baseUrl: string,
): ExtractedProductFields {
  const $ = load(html);

  const h1Title = $("h1").first().text().trim();

  const documentTitle = $("title").first().text().trim();

  const title =
    getMeta($, ['meta[property="og:title"]', 'meta[name="twitter:title"]']) ??
    getItemprop($, "name") ??
    (h1Title || null) ??
    (documentTitle || null);

  const priceRaw =
    getMeta($, [
      'meta[property="product:price:amount"]',
      'meta[property="og:price:amount"]',
    ]) ?? getItemprop($, "price");

  const priceCurrency =
    getMeta($, [
      'meta[property="product:price:currency"]',
      'meta[property="og:price:currency"]',
    ]) ?? getItemprop($, "priceCurrency");

  const image =
    getMeta($, ['meta[property="og:image"]', 'meta[name="twitter:image"]']) ??
    getItemprop($, "image");

  const brand = getItemprop($, "brand") ?? getItemprop($, "manufacturer");

  const condition = getItemprop($, "itemCondition");

  return {
    title: title?.trim() || null,

    description: getMeta($, [
      'meta[name="description"]',
      'meta[property="og:description"]',
    ]),

    brand,

    sku: getItemprop($, "sku"),

    mpn: getItemprop($, "mpn"),

    gtin: getItemprop($, "gtin") ?? getItemprop($, "gtin13"),

    imageUrl: getAbsoluteHttpUrl(image, baseUrl),

    priceRaw,

    priceAmount: getNumber(priceRaw),

    priceCurrency: priceCurrency?.toUpperCase() ?? null,

    availability: getItemprop($, "availability"),

    condition: normalizeCondition(condition),
  };
}
