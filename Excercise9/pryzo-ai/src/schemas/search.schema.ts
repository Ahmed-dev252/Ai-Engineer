import { z } from "zod";

import {
  MAX_SEARCH_MARKETS,
  SEARCH_MARKETS,
  type SearchMarketCode,
} from "@/lib/config/markets";

const marketCodes = SEARCH_MARKETS.map((market) => market.code) as [
  SearchMarketCode,
  ...SearchMarketCode[],
];

export const SearchPreviewSchema = z.object({
  query: z.string().trim().min(3).max(200),

  markets: z
    .array(z.enum(marketCodes))
    .min(1)
    .max(MAX_SEARCH_MARKETS)
    .optional(),

  resultCount: z.coerce.number().int().min(1).max(20).default(10),

  includeOrganic: z.boolean().default(false),
});

export type SearchPreviewInput = z.infer<typeof SearchPreviewSchema>;
