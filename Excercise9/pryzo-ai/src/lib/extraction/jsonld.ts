import type { CheerioAPI } from "cheerio";

import type { ExtractedProductFields } from "@/types/ingestion";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

function getNestedName(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null;
  }

  if (isRecord(value)) {
    return getText(value.name);
  }

  return null;
}

function getImage(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const image = getImage(item);
      if (image) return image;
    }
  }

  if (isRecord(value)) {
    return getText(value.url) ?? getText(value.contentUrl);
  }

  return null;
}

function getPriceNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") {
    return null;
  }

  const raw = String(value).trim();

  // Schema.org price normally uses "." for decimals.
  const amount = Number(raw.replace(/,/g, ""));

  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function getCondition(value: unknown): ExtractedProductFields["condition"] {
  const condition = getText(value)?.toLowerCase() ?? "";

  if (condition.includes("refurbished")) {
    return "refurbished";
  }

  if (condition.includes("used") || condition.includes("secondhand")) {
    return "used";
  }

  if (condition.includes("newcondition")) {
    return "new";
  }

  return "unknown";
}

function collectProducts(
  value: unknown,
  products: JsonRecord[],
  depth = 0,
): void {
  if (depth > 10) return;

  if (Array.isArray(value)) {
    for (const item of value) {
      collectProducts(item, products, depth + 1);
    }

    return;
  }

  if (!isRecord(value)) return;

  const types = Array.isArray(value["@type"])
    ? value["@type"]
    : [value["@type"]];

  const isProduct = types.some((type) => {
    if (typeof type !== "string") {
      return false;
    }

    const normalized = type.toLowerCase().split(/[\/#]/).filter(Boolean).pop();

    return normalized === "product";
  });

  if (isProduct) {
    products.push(value);
  }

  // Handles @graph and nested JSON-LD structures.
  for (const child of Object.values(value)) {
    if (Array.isArray(child) || isRecord(child)) {
      collectProducts(child, products, depth + 1);
    }
  }
}

function emptyFields(): ExtractedProductFields {
  return {
    title: null,
    description: null,
    brand: null,
    sku: null,
    mpn: null,
    gtin: null,
    imageUrl: null,
    priceRaw: null,
    priceAmount: null,
    priceCurrency: null,
    availability: null,
    condition: "unknown",
  };
}

export function extractJsonLdProduct(
  $: CheerioAPI,
): ExtractedProductFields | null {
  const products: JsonRecord[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).contents().text();

    if (!raw.trim()) return;

    try {
      const parsed: unknown = JSON.parse(raw);

      collectProducts(parsed, products);
    } catch {
      // A malformed JSON-LD script should not stop other extractors.
    }
  });

  for (const product of products) {
    const offersValue = product.offers;

    const offers = Array.isArray(offersValue) ? offersValue : [offersValue];

    const offer = offers.find(isRecord);

    const priceSpecification = isRecord(offer?.priceSpecification)
      ? offer.priceSpecification
      : {};

    const rawPrice =
      getText(offer?.price) ??
      getText(offer?.lowPrice) ??
      getText(priceSpecification.price);

    const currency =
      getText(offer?.priceCurrency) ??
      getText(priceSpecification.priceCurrency);

    const availability = getText(offer?.availability);

    const condition = getCondition(offer?.itemCondition);

    const fields: ExtractedProductFields = {
      ...emptyFields(),

      title: getText(product.name),

      description: getText(product.description),

      brand: getNestedName(product.brand),

      sku: getText(product.sku),

      mpn: getText(product.mpn),

      gtin:
        getText(product.gtin) ??
        getText(product.gtin8) ??
        getText(product.gtin12) ??
        getText(product.gtin13) ??
        getText(product.gtin14),

      imageUrl: getImage(product.image),

      priceRaw: rawPrice,

      priceAmount: getPriceNumber(rawPrice),

      priceCurrency: currency?.toUpperCase() ?? null,

      availability,

      condition,
    };

    if (fields.title || fields.priceRaw) {
      return fields;
    }
  }

  return null;
}
