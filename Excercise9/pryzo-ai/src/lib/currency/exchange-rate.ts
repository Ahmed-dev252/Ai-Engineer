export interface ExchangeRate {
  base: string;
  quote: string;
  rate: number;
  date: string | null;
  source: "frankfurter";
}

interface CachedRate {
  value: ExchangeRate;
  fetchedAt: number;
}

const API_BASE_URL = "https://api.frankfurter.dev/v2";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const rateCache = new Map<string, CachedRate>();

const pendingRequests = new Map<string, Promise<ExchangeRate>>();

function normalizeCurrency(currency: string): string {
  const value = currency.trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(value)) {
    throw new Error(`Invalid currency code: ${currency}`);
  }

  return value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const timestamp = Date.parse(`${value}T00:00:00Z`);

  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value
  );
}

async function fetchExchangeRate(
  base: string,
  quote: string,
): Promise<ExchangeRate> {
  const url =
    `${API_BASE_URL}/rate/` +
    `${encodeURIComponent(base)}/` +
    `${encodeURIComponent(quote)}`;

  let response: Response;

  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Unable to connect to the exchange rate service.");
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Exchange rate unavailable for ${base}/${quote}.`);
    }

    throw new Error(`Exchange rate API returned HTTP ${response.status}.`);
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new Error("Exchange rate API returned invalid JSON.");
  }

  if (!isObject(data)) {
    throw new Error("Invalid exchange rate response.");
  }

  if (
    data.base !== base ||
    data.quote !== quote ||
    typeof data.rate !== "number" ||
    !Number.isFinite(data.rate) ||
    data.rate <= 0 ||
    !isValidDate(data.date)
  ) {
    throw new Error("Exchange rate response failed validation.");
  }

  return {
    base,
    quote,
    rate: data.rate,
    date: data.date,
    source: "frankfurter",
  };
}

export async function getExchangeRate(
  baseCurrency: string,
  quoteCurrency: string,
): Promise<ExchangeRate> {
  const base = normalizeCurrency(baseCurrency);
  const quote = normalizeCurrency(quoteCurrency);

  if (base === quote) {
    return {
      base,
      quote,
      rate: 1,
      date: null,
      source: "frankfurter",
    };
  }

  const cacheKey = `${base}:${quote}`;

  const cached = rateCache.get(cacheKey);

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  const pending = pendingRequests.get(cacheKey);

  if (pending) {
    return pending;
  }

  const request = fetchExchangeRate(base, quote);

  pendingRequests.set(cacheKey, request);

  try {
    const result = await request;

    rateCache.set(cacheKey, {
      value: result,
      fetchedAt: Date.now(),
    });

    return result;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

export function clearExchangeRateCache(): void {
  rateCache.clear();
  pendingRequests.clear();
}
