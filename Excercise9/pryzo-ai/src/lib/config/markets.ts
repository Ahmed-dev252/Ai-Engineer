export const SEARCH_MARKETS = [
  {
    code: "us",
    name: "United States",
    language: "en",
    currency: "USD",
  },
  {
    code: "gb",
    name: "United Kingdom",
    language: "en",
    currency: "GBP",
  },
  {
    code: "ae",
    name: "United Arab Emirates",
    language: "en",
    currency: "AED",
  },
  {
    code: "cn",
    name: "China",
    language: "en",
    currency: "CNY",
  },
  {
    code: "de",
    name: "Germany",
    language: "en",
    currency: "EUR",
  },
  {
    code: "in",
    name: "India",
    language: "en",
    currency: "INR",
  },
  {
    code: "fr",
    name: "France",
    language: "en",
    currency: "EUR",
  },
  {
    code: "sa",
    name: "Saudi Arabia",
    language: "en",
    currency: "SAR",
  },
  {
    code: "jp",
    name: "Japan",
    language: "en",
    currency: "JPY",
  },
  {
    code: "tr",
    name: "Turkey",
    language: "en",
    currency: "TRY",
  },
] as const;

export type SearchMarketCode = (typeof SEARCH_MARKETS)[number]["code"];

export const DEFAULT_SEARCH_MARKETS: SearchMarketCode[] = [
  "us",
  "gb",
  "ae",
  "cn",
  "de",
  "in",
];

export const MAX_SEARCH_MARKETS = 6;

export function getMarket(code: SearchMarketCode) {
  return SEARCH_MARKETS.find((market) => market.code === code);
}
