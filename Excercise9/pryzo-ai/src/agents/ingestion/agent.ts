import { load } from "cheerio";

import type {
  ExtractedProductFields,
  ProductPageData,
  IngestionResult,
  ExtractionSource,
} from "@/types/ingestion";

import { extractShippingOptions } from "@/lib/extraction/shipping";

import { extractJsonLdProduct } from "@/lib/extraction/jsonld";

import { extractHtmlProduct } from "@/lib/extraction/html";

import { safeFetchText } from "@/lib/extraction/http-fetch";

import { isAllowedByRobots } from "@/lib/extraction/robots";

import { renderProductPage } from "@/lib/extraction/browser";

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

function mergeFields(
  ...sources: Array<ExtractedProductFields | null>
): ExtractedProductFields {
  const fields = emptyFields();

  for (const source of sources) {
    if (!source) continue;

    fields.title ??= source.title;
    fields.description ??= source.description;
    fields.brand ??= source.brand;

    fields.sku ??= source.sku;
    fields.mpn ??= source.mpn;
    fields.gtin ??= source.gtin;

    fields.imageUrl ??= source.imageUrl;

    fields.priceRaw ??= source.priceRaw;
    fields.priceAmount ??= source.priceAmount;
    fields.priceCurrency ??= source.priceCurrency;

    fields.availability ??= source.availability;

    if (fields.condition === "unknown" && source.condition !== "unknown") {
      fields.condition = source.condition;
    }
  }

  return fields;
}

function normalizeImageUrl(
  image: string | null,
  baseUrl: string,
): string | null {
  if (!image) return null;

  try {
    const url = new URL(image, baseUrl);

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

function hasProductInformation(fields: ExtractedProductFields): boolean {
  return Boolean(
    fields.title ||
    fields.description ||
    fields.priceRaw ||
    fields.brand ||
    fields.sku,
  );
}

export async function ingestProductPage(
  sourceUrl: string,
): Promise<IngestionResult> {
  const normalizedSourceUrl = sourceUrl.trim();

  let initialUrl: URL;

  try {
    initialUrl = new URL(normalizedSourceUrl);
  } catch {
    return {
      sourceUrl,
      status: "failed",
      data: null,
      error: "Invalid product URL.",
    };
  }

  try {
    // STEP 1: Check the website's robots policy.

    const allowed = await isAllowedByRobots(initialUrl.toString());

    if (!allowed) {
      return {
        sourceUrl,
        status: "blocked",
        data: null,
        error: "Website does not permit this page to be fetched.",
      };
    }

    // STEP 2: Fetch HTML safely.

    const response = await safeFetchText(initialUrl.toString(), {
      maxBytes: Number(process.env.MAX_HTML_BYTES || 2_000_000),

      timeoutMs: Number(process.env.PAGE_FETCH_TIMEOUT_MS || 15_000),

      maxRedirects: Number(process.env.MAX_PAGE_REDIRECTS || 4),

      accept: "text/html,application/xhtml+xml",

      // Re-check robots rules after redirects too.
      beforeRequest: isAllowedByRobots,
    });

    if (response.status < 200 || response.status >= 300) {
      return {
        sourceUrl,
        status: "failed",
        data: null,
        error: `Website returned HTTP ${response.status}.`,
      };
    }

    if (
      !response.contentType.includes("text/html") &&
      !response.contentType.includes("application/xhtml+xml")
    ) {
      return {
        sourceUrl,
        status: "failed",
        data: null,
        error: "The source URL did not return an HTML page.",
      };
    }

    // STEP 3: Extract JSON-LD and HTML fields.

    const $ = load(response.body);

    const jsonLdFields = extractJsonLdProduct($);

    const htmlFields = extractHtmlProduct(response.body, response.finalUrl);

    let browserJsonLdFields: ExtractedProductFields | null = null;

    let browserHtmlFields: ExtractedProductFields | null = null;

    let browserRenderedHtml: string | null = null;

    // STEP 4: Optional JavaScript rendering fallback.

    const initialFields = mergeFields(jsonLdFields, htmlFields);

    const needsBrowserFallback =
      !initialFields.title ||
      !initialFields.priceAmount ||
      !initialFields.priceCurrency;

    if (
      needsBrowserFallback &&
      process.env.ENABLE_PLAYWRIGHT_FALLBACK === "true"
    ) {
      try {
        const browserAllowed = await isAllowedByRobots(response.finalUrl);

        if (browserAllowed) {
          const renderedHtml = await renderProductPage(response.finalUrl);

          browserRenderedHtml = renderedHtml;
          const browser$ = load(renderedHtml);

          browserJsonLdFields = extractJsonLdProduct(browser$);

          browserHtmlFields = extractHtmlProduct(
            renderedHtml,
            response.finalUrl,
          );
        }
      } catch (error) {
        // Browser fallback errors do not discard useful HTML results.
        console.warn(
          "[PRYZO BROWSER FALLBACK]",
          error instanceof Error ? error.message : "Browser extraction failed.",
        );
      }
    }

    // STEP 5: Merge structured data and fallback data.

    const fields = mergeFields(
      jsonLdFields,
      browserJsonLdFields,
      browserHtmlFields,
      htmlFields,
    );

    let extractionSource: ExtractionSource = "none";

    if (jsonLdFields?.title || jsonLdFields?.priceRaw) {
      extractionSource = "json-ld";
    } else if (
      browserJsonLdFields?.title ||
      browserHtmlFields?.title ||
      browserHtmlFields?.priceRaw
    ) {
      extractionSource = "playwright";
    } else if (hasProductInformation(htmlFields)) {
      extractionSource = "html";
    }

    fields.imageUrl = normalizeImageUrl(fields.imageUrl, response.finalUrl);

    // Never invent missing price or currency values.
    const completePrice =
      fields.priceAmount !== null && fields.priceCurrency !== null;

    const status =
      fields.title && completePrice
        ? "extracted"
        : hasProductInformation(fields)
          ? "partial"
          : "failed";

    const fetchedAt = new Date().toISOString();

    const initialShippingOptions = extractShippingOptions(
      response.body,
      response.finalUrl,
      fetchedAt,
    );

    const browserShippingOptions = browserRenderedHtml
      ? extractShippingOptions(
          browserRenderedHtml,
          response.finalUrl,
          fetchedAt,
        )
      : [];

    const shippingMap = new Map<
      string,
      (typeof initialShippingOptions)[number]
    >();

    for (const option of [
      ...initialShippingOptions,
      ...browserShippingOptions,
    ]) {
      const key = [
        option.evidenceSource,
        option.status,
        option.amount,
        option.currency,
        option.destination,
        option.sourceUrl,
      ].join(":");

      shippingMap.set(key, option);
    }

    const shippingOptions = Array.from(shippingMap.values()).slice(0, 12);

    const pageData: ProductPageData = {
      ...fields,

      shippingOptions,

      sourceUrl,

      finalUrl: response.finalUrl,

      domain: new URL(response.finalUrl).hostname,

      httpStatus: response.status,

      robotsAllowed: true,

      extractionSource,

      fetchedAt: new Date().toISOString(),
    };

    return {
      sourceUrl,

      status,

      data: pageData,

      error:
        status === "failed"
          ? "No usable product information was found."
          : status === "partial"
            ? "Some product details could not be extracted."
            : null,
    };
  } catch (error) {
    return {
      sourceUrl,

      status: "failed",

      data: null,

      error:
        error instanceof Error
          ? error.message
          : "Product page extraction failed.",
    };
  }
}
