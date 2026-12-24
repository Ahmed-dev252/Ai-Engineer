import { describe, expect, it } from "vitest";

import { analyzeShipping } from "./shipping-analysis";

const baseEvidence = {
  amount: 25,
  currency: "EUR",
  destination: "SO" as const,
  evidenceText: "Schema.org shipping information",
  sourceUrl: "https://store.example.com/product",
  fetchedAt: "2026-12-23T10:00:00.000Z",
};

describe("Shipping Analysis Agent", () => {
  it("returns unknown when evidence is missing", () => {
    const result = analyzeShipping(null);

    expect(result.status).toBe("unknown");
    expect(result.destination).toBe("SO");
    expect(result.amount).toBeNull();
    expect(result.currency).toBeNull();
  });

  it("accepts JSON-LD verified shipping to Somalia", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      status: "verified",
      evidenceSource: "json-ld",
    });

    expect(result.status).toBe("verified");
    expect(result.originalAmount).toBe(25);
    expect(result.originalCurrency).toBe("EUR");
    expect(result.amount).toBeNull();
    expect(result.currency).toBeNull();
  });

  it("keeps HTML shipping as estimated", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      status: "estimated",
      evidenceSource: "html",
    });

    expect(result.status).toBe("estimated");
    expect(result.originalAmount).toBe(25);
  });

  it("rejects HTML evidence marked as verified", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      status: "verified",
      evidenceSource: "html",
    });

    expect(result.status).toBe("unknown");
  });

  it("rejects JSON-LD evidence incorrectly marked as estimated", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      status: "estimated",
      evidenceSource: "json-ld",
    });

    expect(result.status).toBe("unknown");
  });

  it("rejects a different destination", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      destination: "US" as "SO",
      status: "verified",
      evidenceSource: "json-ld",
    });

    expect(result.status).toBe("unknown");
  });

  it("rejects invalid currency", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      currency: "EURO",
      status: "verified",
      evidenceSource: "json-ld",
    });

    expect(result.status).toBe("unknown");
  });

  it("rejects verified evidence without a source URL", () => {
    const result = analyzeShipping({
      ...baseEvidence,
      sourceUrl: "",
      status: "verified",
      evidenceSource: "json-ld",
    });

    expect(result.status).toBe("unknown");
  });
});
