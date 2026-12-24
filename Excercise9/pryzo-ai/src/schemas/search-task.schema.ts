import { z } from "zod";

import { SearchPreviewSchema } from "@/schemas/search.schema";

export const StartSearchSchema = SearchPreviewSchema;

export type StartSearchInput = z.infer<typeof StartSearchSchema>;

export const SearchTaskIdSchema = z.object({
  taskId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid search task ID."),
});
