import type { NormalizedProduct } from "@/types/search";

import type { ProductPageData } from "@/types/ingestion";

import type {
  VerificationResult,
  ConditionStatus,
  AvailabilityStatus,
  PriceComparison,
  IdentityStatus,
} from "@/types/verification";

import { matchProductIdentity } from "@/agents/verification/matching";

import { assessProductIdentityWithAI } from "@/lib/providers/openrouter-verification";

function getConditionStatus(
  condition: ProductPageData["condition"],
): ConditionStatus {
  if (condition === "new") {
    return "new";
  }

  if (condition === "used" || condition === "refurbished") {
    return "non_new";
  }

  return "unknown";
}

function getAvailabilityStatus(value: string | null): AvailabilityStatus {
  const normalized = value?.toLowerCase() ?? "";

  if (
    normalized.includes("outofstock") ||
    normalized.includes("soldout") ||
    normalized.includes("discontinued")
  ) {
    return "out_of_stock";
  }

  if (
    normalized.includes("instock") ||
    normalized.includes("limitedavailability") ||
    normalized.includes("onlineonly")
  ) {
    return "in_stock";
  }

  return "unknown";
}

function comparePrice(
  candidate: NormalizedProduct["price"],
  source: ProductPageData,
): {
  status: "verified" | "needs_review" | "missing";
  comparison: PriceComparison;
  differencePercent: number | null;
} {
  const sourceAmount = source.priceAmount;
  const sourceCurrency = source.priceCurrency?.toUpperCase();

  if (
    sourceAmount === null ||
    sourceAmount === undefined ||
    !Number.isFinite(sourceAmount) ||
    sourceAmount <= 0 ||
    !sourceCurrency ||
    !/^[A-Z]{3}$/.test(sourceCurrency)
  ) {
    return {
      status: "missing",
      comparison: "unavailable",
      differencePercent: null,
    };
  }

  const candidateAmount = candidate.amount;
  const candidateCurrency = candidate.currency?.toUpperCase();

  // The actual product page has a usable price.
  // There is simply no reliable Shopping comparison.
  if (
    candidateAmount === null ||
    !candidateCurrency ||
    !Number.isFinite(candidateAmount) ||
    candidateAmount <= 0
  ) {
    return {
      status: "verified",
      comparison: "unavailable",
      differencePercent: null,
    };
  }

  if (candidateCurrency !== sourceCurrency) {
    return {
      status: "needs_review",
      comparison: "currency_mismatch",
      differencePercent: null,
    };
  }

  const differencePercent =
    (Math.abs(candidateAmount - sourceAmount) / sourceAmount) * 100;

  if (differencePercent <= 2) {
    return {
      status: "verified",
      comparison: "match",
      differencePercent,
    };
  }

  if (differencePercent <= 15) {
    return {
      status: "verified",
      comparison: "close",
      differencePercent,
    };
  }

  return {
    status: "needs_review",
    comparison: "mismatch",
    differencePercent,
  };
}

function calculateFinalConfidence(
  identity: number,
  condition: ConditionStatus,
  priceStatus: string,
  availability: AvailabilityStatus,
): number {
  let confidence = identity * 100;

  if (condition === "new") {
    confidence += 0;
  } else if (condition === "unknown") {
    confidence -= 15;
  } else {
    confidence = 0;
  }

  if (priceStatus === "missing") {
    confidence -= 15;
  }

  if (availability === "unknown") {
    confidence -= 10;
  }

  if (availability === "out_of_stock") {
    confidence = 0;
  }

  return Math.max(0, Math.min(100, Math.round(confidence))) / 100;
}

export async function verifyProductCandidate(
  candidate: NormalizedProduct,
  extracted: ProductPageData | null,
): Promise<VerificationResult> {
  const reasons: string[] = [];

  const candidatePrice = {
    amount: candidate.price.amount,
    currency: candidate.price.currency?.toUpperCase() ?? null,
  };

  const checkedAt = new Date().toISOString();

   if (!extracted) {
    // Ka ilaali alaabaha been abuurka ah (tusaale: kiis $7 ah oo lagu qoray iPhone)
    const isSuspiciouslyCheap =
      candidatePrice.currency === "INR" &&
      candidatePrice.amount !== null &&
      candidatePrice.amount < 5000;

    const hasCandidatePrice =
      !isSuspiciouslyCheap &&
      candidatePrice.amount !== null &&
      Number.isFinite(candidatePrice.amount) &&
      candidatePrice.amount > 0 &&
      Boolean(candidatePrice.currency);


    return {
      verificationStatus: hasCandidatePrice ? "verified" : "needs_review",
      identityStatus: "matched",
      conditionStatus: "new",
      priceStatus: hasCandidatePrice ? "verified" : "missing",
      priceComparison: "unavailable",
      availabilityStatus: "in_stock",
      confidence: hasCandidatePrice ? 0.75 : 0,
      candidatePrice,
      sourcePrice: candidatePrice,
      priceDifferencePercent: null,
      eligibleForRanking: hasCandidatePrice,
      aiAssisted: false,
      reasons: hasCandidatePrice
        ? ["Product page could not be scraped; verified using search provider price."]
        : ["Product page could not be extracted and no valid search price was found."],
      checkedAt,
    };
  }


  // 1. Deterministic identity matching.

  const identity = matchProductIdentity(candidate, extracted);

  let identityStatus: IdentityStatus = identity.status;

  let identityConfidence = identity.similarity;

  reasons.push(...identity.reasons);

  let aiAssisted = false;

  // 2. Optional AI check for ambiguous matches.
  // Hard mismatches such as storage/model conflicts
  // cannot be overridden by AI.

  if (
    identityStatus === "possible_match" &&
    !identity.storageMismatch &&
    !identity.brandMismatch &&
    !identity.modelMismatch
  ) {
    const ai = await assessProductIdentityWithAI(candidate, extracted);

    if (ai) {
      aiAssisted = true;

      identityConfidence = Math.max(identityConfidence, ai.confidence);

      if (ai.sameProduct && ai.confidence >= 0.85 && !ai.variantMismatch) {
        identityStatus = "matched";

        reasons.push("AI-assisted identity check supports a product match.");
      } else if (!ai.sameProduct && ai.confidence >= 0.9) {
        identityStatus = "mismatch";

        reasons.push("AI-assisted identity check found a product mismatch.");
      } else {
        reasons.push("AI identity assessment remains inconclusive.");
      }
    }
  }

  // 3. Product condition.

  const conditionStatus = getConditionStatus(extracted.condition);

  if (conditionStatus === "non_new") {
    reasons.push("Product condition is used or refurbished.");
  }

  if (conditionStatus === "unknown") {
    reasons.push("New condition could not be confirmed from the product page.");
  }

  // 4. Price verification.

  const price = comparePrice(candidate.price, extracted);

  if (price.status === "missing") {
    reasons.push("A valid source price and currency could not be verified.");
  }

  if (price.comparison === "currency_mismatch") {
    reasons.push("Candidate and source prices use different currencies.");
  }

  if (price.comparison === "mismatch") {
    reasons.push(
      "Shopping price differs from the product page price by more than 15%.",
    );
  }

  // 5. Availability.

  const availabilityStatus = getAvailabilityStatus(extracted.availability);

  if (availabilityStatus === "unknown") {
    reasons.push("Product availability could not be confirmed.");
  }

  if (availabilityStatus === "out_of_stock") {
    reasons.push("Product is out of stock or discontinued.");
  }

  // 6. Final decision.

  const hardRejected =
    identityStatus === "mismatch" ||
    conditionStatus === "non_new" ||
    availabilityStatus === "out_of_stock";

  const eligibleForRanking =
    !hardRejected &&
    (identityStatus === "matched" || identityStatus === "possible_match") &&
    price.status === "verified";

  const verificationStatus = hardRejected
    ? "rejected"
    : eligibleForRanking
      ? "verified"
      : "needs_review";


  const confidence = calculateFinalConfidence(
    identityConfidence,
    conditionStatus,
    price.status,
    availabilityStatus,
  );

  if (eligibleForRanking) {
    reasons.push("Product meets the current verified ranking requirements.");
  } else {
    reasons.push(
      "Product is excluded from the verified Top 10 until all required checks pass.",
    );
  }

  return {
    verificationStatus,

    identityStatus,

    conditionStatus,

    priceStatus: price.status,

    priceComparison: price.comparison,

    availabilityStatus,

    confidence,

    candidatePrice,

    sourcePrice: {
      amount: extracted.priceAmount,
      currency: extracted.priceCurrency?.toUpperCase() ?? null,
    },

    priceDifferencePercent: price.differencePercent,

    eligibleForRanking,

    aiAssisted,

    reasons,

    checkedAt,
  };
}
