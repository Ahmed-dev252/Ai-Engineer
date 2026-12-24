export const APP_CONFIG = {
  name: "Pryzo AI",

  tagline: "Search smarter. Compare better. Buy cheaper.",

  defaults: {
    market: "worldwide",
    destination: "SO",
    currency: "USD",
    condition: "new",
  },

  search: {
    defaultResults: 10,
    maxResults: 10,
    maxSearchMarkets: 6,

    maxIngestionUrls: (() => {
      const value = Number(process.env.MAX_INGESTION_URLS || 30);

      return Number.isInteger(value) && value > 0 ? Math.min(value, 30) : 30;
    })(),
  },
} as const;
