import { describe, expect, it } from "vitest";

import { extractShippingOptions } from "./shipping";

const SOURCE_URL = "https://store.example.com/products/phone";

describe("Shipping Extraction Engine", () => {
  it("extracts verified Somalia shipping from JSON-LD", () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Test Smartphone",
            "offers": {
              "@type": "Offer",
              "price": "500",
              "priceCurrency": "USD",
              "shippingDetails": {
                "@type": "OfferShippingDetails",
                "shippingRate": {
                  "@type": "MonetaryAmount",
                  "value": "25",
                  "currency": "USD"
                },
                "shippingDestination": {
                  "@type": "DefinedRegion",
                  "addressCountry": {
                    "@type": "Country",
                    "name": "Somalia",
                    "identifier": "SO"
                  }
                }
              }
            }
          }
          </script>
        </head>
        <body>
          <h1>Test Smartphone</h1>
        </body>
      </html>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    const verified = result.find((item) => item.evidenceSource === "json-ld");

    expect(verified).toBeDefined();
    expect(verified?.amount).toBe(25);
    expect(verified?.currency).toBe("USD");
    expect(verified?.destination).toBe("SO");
    expect(verified?.status).toBe("verified");
  });

  it("rejects shipping information for the USA", () => {
    const html = `
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": "Test Product",
        "offers": {
          "@type": "Offer",
          "priceCurrency": "USD",
          "shippingDetails": {
            "@type": "OfferShippingDetails",
            "shippingRate": {
              "value": 20,
              "currency": "USD"
            },
            "shippingDestination": {
              "@type": "DefinedRegion",
              "addressCountry": "US"
            }
          }
        }
      }
      </script>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    expect(result.some((item) => item.destination === "SO")).toBe(false);
  });

  it("extracts estimated HTML shipping with an explicit USD price", () => {
    const html = `
      <html>
        <body>
          <p>
            Shipping to Somalia: USD 25.00
          </p>
        </body>
      </html>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    const estimated = result.find((item) => item.evidenceSource === "html");

    expect(estimated).toBeDefined();
    expect(estimated?.amount).toBe(25);
    expect(estimated?.currency).toBe("USD");
    expect(estimated?.status).toBe("estimated");
  });

  it("does not accept ambiguous dollar currency symbols", () => {
    const html = `
      <html>
        <body>
          <p>
            Shipping to Somalia: $25
          </p>
        </body>
      </html>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    expect(
      result.filter((item) => item.evidenceSource === "html"),
    ).toHaveLength(0);
  });

  it("does not extract shipping for another country", () => {
    const html = `
      <html>
        <body>
          <p>
            Shipping to United States: USD 25
          </p>
        </body>
      </html>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    expect(result).toHaveLength(0);
  });

  it("recognizes explicit free shipping to Somalia as estimated", () => {
    const html = `
      <html>
        <body>
          <p>Free shipping to Somalia</p>
        </body>
      </html>
    `;

    const result = extractShippingOptions(html, SOURCE_URL);

    const freeShipping = result.find((item) => item.evidenceSource === "html");

    expect(freeShipping).toBeDefined();
    expect(freeShipping?.amount).toBe(0);
    expect(freeShipping?.currency).toBe("USD");
    expect(freeShipping?.status).toBe("estimated");
  });

  it("does not extract a missing or invalid source URL", () => {
    const html = `
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Product",
        "offers": {
          "@type": "Offer",
          "priceCurrency": "USD",
          "shippingDetails": {
            "@type": "OfferShippingDetails",
            "shippingRate": {
              "value": 0,
              "currency": "USD"
            },
            "shippingDestination": {
              "@type": "DefinedRegion",
              "addressCountry": "SO"
            }
          }
        }
      }
      </script>
    `;

    expect(extractShippingOptions(html, "file:///private/page")).toHaveLength(
      0,
    );
  });
});
