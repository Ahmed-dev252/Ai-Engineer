import { afterEach, describe, expect, it, vi } from "vitest";

import { clearExchangeRateCache, getExchangeRate } from "./exchange-rate";

import { convertCurrency } from "./convert-currency";

function createResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

afterEach(() => {
  clearExchangeRateCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Pryzo AI Currency Conversion", () => {
  it("retrieves a valid exchange rate", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createResponse({
          date: "2026-12-22",
          base: "EUR",
          quote: "USD",
          rate: 1.17,
        }),
      ),
    );

    const result = await getExchangeRate("EUR", "USD");

    expect(result.rate).toBe(1.17);
    expect(result.base).toBe("EUR");
    expect(result.quote).toBe("USD");
  });

  it("converts EUR into USD", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createResponse({
          date: "2026-12-22",
          base: "EUR",
          quote: "USD",
          rate: 1.17,
        }),
      ),
    );

    const result = await convertCurrency(100, "EUR", "USD");

    expect(result.convertedAmount).toBe(117);
    expect(result.convertedCurrency).toBe("USD");
    expect(result.exchangeRate).toBe(1.17);
  });

  it("uses rate 1 for identical currencies", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    const result = await convertCurrency(250, "USD", "USD");

    expect(result.convertedAmount).toBe(250);
    expect(result.exchangeRate).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("caches repeated exchange rate requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponse({
        date: "2026-12-22",
        base: "EUR",
        quote: "USD",
        rate: 1.17,
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await getExchangeRate("EUR", "USD");
    await getExchangeRate("EUR", "USD");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid currency codes", async () => {
    await expect(getExchangeRate("EURO", "USD")).rejects.toThrow(
      "Invalid currency code",
    );
  });

  it("rejects negative amounts", async () => {
    await expect(convertCurrency(-100, "EUR", "USD")).rejects.toThrow(
      "Invalid currency amount.",
    );
  });

  it("rejects unavailable exchange rates", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(createResponse({}, 404)));

    await expect(getExchangeRate("ABC", "XYZ")).rejects.toThrow(
      "Exchange rate unavailable for ABC/XYZ.",
    );
  });

  it("rejects invalid API data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createResponse({
          date: "invalid-date",
          base: "EUR",
          quote: "USD",
          rate: -1,
        }),
      ),
    );

    await expect(getExchangeRate("EUR", "USD")).rejects.toThrow(
      "Exchange rate response failed validation.",
    );
  });
});
