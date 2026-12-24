import { z } from "zod";

export const IngestionPreviewSchema = z.object({
  url: z.string().trim().url().max(2048),
});
