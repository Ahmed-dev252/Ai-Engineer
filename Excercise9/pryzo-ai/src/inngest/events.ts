import { eventType, staticSchema } from "inngest";

import type { SearchMarketCode } from "@/lib/config/markets";

export type ProductSearchRequested = {
  taskId: string;
  query: string;
  markets: SearchMarketCode[];
  resultCount: number;
  includeOrganic: boolean;
};

export const productSearchRequested = eventType(
  "pryzo/product.search.requested",
  {
    schema: staticSchema<ProductSearchRequested>(),
  },
);
