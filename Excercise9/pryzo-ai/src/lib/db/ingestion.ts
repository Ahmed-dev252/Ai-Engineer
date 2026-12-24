import mongoose from "mongoose";

import { connectDB } from "@/lib/db/mongoose";

import IngestionRecordModel from "@/models/IngestionRecord";

import type { NormalizedProduct } from "@/types/search";

import type { IngestionResult } from "@/types/ingestion";
import type { ProductPageData } from "@/types/ingestion";

export async function saveIngestionRecord(
  taskId: string,
  candidate: NormalizedProduct,
  result: IngestionResult,
) {
  if (!mongoose.isValidObjectId(taskId)) {
    throw new Error("Invalid search task ID.");
  }

  await connectDB();

  const fetchedAt = result.data?.fetchedAt
    ? new Date(result.data.fetchedAt)
    : new Date();

  return IngestionRecordModel.findOneAndUpdate(
    {
      taskId,
      sourceUrl: candidate.productUrl,
    },
    {
      $set: {
        candidateTitle: candidate.title,

        seller: candidate.seller,

        market: candidate.market,

        status: result.status,

        extractedData: result.data,

        error: result.error,

        fetchedAt,
      },
    },
    {
      upsert: true,

      new: true,

      runValidators: true,

      setDefaultsOnInsert: true,
    },
  );
}

export async function getIngestionRecord(
  taskId: string,
  sourceUrl: string,
): Promise<ProductPageData | null> {
  if (!mongoose.isValidObjectId(taskId)) {
    throw new Error("Invalid search task ID.");
  }

  await connectDB();

  const record = await IngestionRecordModel.findOne({
    taskId,
    sourceUrl,
  }).lean();

  return (record?.extractedData as ProductPageData | null) ?? null;
}
