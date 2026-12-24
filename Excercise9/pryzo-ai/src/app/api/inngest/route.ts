import { serve } from "inngest/next";

import { inngest } from "@/inngest/client";

import { productSearchWorkflow } from "@/inngest/functions/product-search";

export const { GET, POST, PUT } = serve({
  client: inngest,

  functions: [productSearchWorkflow],
});
