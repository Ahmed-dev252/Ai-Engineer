import type { NormalizedProduct } from "@/types/search";

import type { ProductPageData } from "@/types/ingestion";

import type { IdentityStatus } from "@/types/verification";

const STOP_WORDS = new Set([
  "new",
  "brand",
  "original",
  "official",
  "buy",
  "online",
  "sale",
  "shop",
  "for",
  "with",
  "the",
  "and",
]);

const VARIANT_TOKENS = new Set([
  "pro",
  "max",
  "plus",
  "ultra",
  "mini",
  "lite",
  "fe",
  "air",
  "slim",
  "fold",
  "flip",
  "edge",
]);

export function normalizeProductText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenize(value: string): Set<string> {
  return new Set(
    normalizeProductText(value)
      .split(" ")
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token)),
  );
}

export function calculateTitleSimilarity(
  first: string,
  second: string,
): number {
  const firstTokens = tokenize(first);
  const secondTokens = tokenize(second);

  if (!firstTokens.size || !secondTokens.size) {
    return 0;
  }

  const intersection = [...firstTokens].filter((token) =>
    secondTokens.has(token),
  ).length;

  const union = new Set([...firstTokens, ...secondTokens]).size;

  return intersection / union;
}

function normalizeBrand(value: string): string {
  return normalizeProductText(value)
    .replace(/\b(inc|llc|ltd|corporation|corp)\b/g, "")
    .trim();
}

export function extractStorage(value: string): string | null {
  const normalized = normalizeProductText(value);

  const match = normalized.match(/\b(\d+(?:\.\d+)?)\s*(gb|tb)\b/);

  if (!match) return null;

  return `${match[1]}${match[2]}`;
}

function extractModelNumbers(value: string): string[] {
  const normalized = normalizeProductText(value);

  return normalized.match(/\b[a-z]*\d+[a-z0-9-]*\b/g) ?? [];
}

function extractModelVariants(value: string): Set<string> {
  return new Set(
    [...tokenize(value)].filter((token) => VARIANT_TOKENS.has(token)),
  );
}

export interface ProductIdentityAssessment {
  status: IdentityStatus;

  similarity: number;

  storageMismatch: boolean;

  brandMismatch: boolean;

  modelMismatch: boolean;

  variantMismatch: boolean;

  confidence: number;

  reasons: string[];
}

export function matchProductIdentity(
  candidate: NormalizedProduct,
  extracted: ProductPageData,
): ProductIdentityAssessment {
  const reasons: string[] = [];

  const extractedTitle = [
    extracted.title,
    extracted.brand,
    extracted.sku,
    extracted.mpn,
  ]
    .filter(Boolean)
    .join(" ");

  const similarity = calculateTitleSimilarity(candidate.title, extractedTitle);

  const candidateStorage = extractStorage(candidate.title);

  const sourceStorage = extractStorage(
    `${extracted.title ?? ""} ${extracted.description ?? ""}`,
  );

  const storageMismatch = Boolean(
    candidateStorage && sourceStorage && candidateStorage !== sourceStorage,
  );

  const knownBrands = [
    "apple",
    "samsung",
    "sony",
    "google",
    "microsoft",
    "dell",
    "hp",
    "lenovo",
    "asus",
    "acer",
    "xiaomi",
    "huawei",
    "oppo",
    "vivo",
    "motorola",
    "oneplus",
    "nokia",
    "lg",
    "canon",
    "nikon",
    "bose",
    "jbl",
  ];

  const normalizedCandidate = normalizeBrand(candidate.title);

  const candidateBrand = knownBrands.find((brand) =>
    new RegExp(`\\b${brand}\\b`, "i").test(normalizedCandidate),
  );

  const sourceBrand = extracted.brand ? normalizeBrand(extracted.brand) : "";

  const brandMismatch = Boolean(
    candidateBrand &&
    sourceBrand &&
    candidateBrand !== sourceBrand &&
    !sourceBrand.includes(candidateBrand) &&
    !candidateBrand.includes(sourceBrand),
  );

  const candidateModels = extractModelNumbers(candidate.title);

  const sourceModels = extractModelNumbers(
    `${extracted.title ?? ""} ${extracted.sku ?? ""} ${extracted.mpn ?? ""}`,
  );

  const modelMismatch = Boolean(
    candidateModels.length > 0 &&
    sourceModels.length > 0 &&
    !candidateModels.some((model) => sourceModels.includes(model)),
  );

  const candidateVariants = extractModelVariants(candidate.title);

  const sourceVariants = extractModelVariants(
    `${extracted.title ?? ""} ${extracted.description ?? ""}`,
  );

  const variantMismatch =
    candidateVariants.size > 0 &&
    sourceVariants.size > 0 &&
    ([...candidateVariants].some((variant) => !sourceVariants.has(variant)) ||
      [...sourceVariants].some((variant) => !candidateVariants.has(variant)));

  if (storageMismatch) {
    reasons.push(
      `Storage mismatch: candidate ${candidateStorage}, source ${sourceStorage}.`,
    );
  }

  if (brandMismatch) {
    reasons.push("Candidate and source brands differ.");
  }

  if (modelMismatch) {
    reasons.push("Product model identifiers differ.");
  }

  if (variantMismatch) {
    reasons.push("Product model variant differs from the requested variant.");
  }

  if (!extracted.title) {
    reasons.push("Source product title is missing.");
  }

  let status: IdentityStatus;

  if (
    storageMismatch ||
    brandMismatch ||
    modelMismatch ||
    variantMismatch ||
    similarity < 0.25
  ) {
    status = "mismatch";
  } else if (similarity >= 0.55) {
    status = "matched";
  } else {
    status = "possible_match";

    reasons.push("Product title similarity requires further review.");
  }

  return {
    status,

    similarity,

    storageMismatch,

    brandMismatch,

    modelMismatch,

    variantMismatch,

    confidence: Math.round(similarity * 100) / 100,

    reasons,
  };
}
