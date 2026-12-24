import type { ExtractedShippingOption } from "@/types/ingestion";

import type { ShippingInformation } from "@/types/ranking";

export type ShippingEvidence = ExtractedShippingOption;

function isValidSourceUrl(value: string | null): boolean {
  if (!value) return false;

  try {
    const url = new URL(value);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return false;
    }

    if (url.username || url.password) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function unknownShipping(): ShippingInformation {
  return {
    amount: null,
    currency: null,

    originalAmount: null,
    originalCurrency: null,

    destination: "SO",

    status: "unknown",

    sourceUrl: null,
  };
}

export function analyzeShipping(
  evidence: ShippingEvidence | null | undefined,
): ShippingInformation {
  if (!evidence) {
    return unknownShipping();
  }

  const currency = evidence.currency.trim().toUpperCase();

  const validAmount = Number.isFinite(evidence.amount) && evidence.amount >= 0;

  const validCurrency = /^[A-Z]{3}$/.test(currency);

  const validDestination = evidence.destination === "SO";

  const validSource = isValidSourceUrl(evidence.sourceUrl);

  if (!validAmount || !validCurrency || !validDestination || !validSource) {
    return unknownShipping();
  }

  // Structured JSON-LD is required for verified shipping.
  if (evidence.status === "verified" && evidence.evidenceSource !== "json-ld") {
    return unknownShipping();
  }

  // Visible HTML text is treated as an estimate.
  if (evidence.status === "estimated" && evidence.evidenceSource !== "html") {
    return unknownShipping();
  }

  return {
    amount: null,
    currency: null,

    originalAmount: evidence.amount,
    originalCurrency: currency,

    destination: "SO",

    status: evidence.status,

    sourceUrl: evidence.sourceUrl,
  };
}
