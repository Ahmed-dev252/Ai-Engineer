import mongoose from "mongoose";

import { connectDB } from "@/lib/db/mongoose";

import VerificationRecordModel from "@/models/VerificationRecord";

import type { NormalizedProduct } from "@/types/search";

import type { VerificationResult } from "@/types/verification";

export async function saveVerificationRecord(
  taskId: string,
  candidate: NormalizedProduct,
  result: VerificationResult,
) {
  if (!mongoose.isValidObjectId(taskId)) {
    throw new Error("Invalid search task ID.");
  }

  await connectDB();

  return VerificationRecordModel.findOneAndUpdate(
    {
      taskId,
      sourceUrl: candidate.productUrl,
    },
    {
      $set: {
        candidateTitle: candidate.title,

        seller: candidate.seller,

        market: candidate.market,

        verificationStatus: result.verificationStatus,

        eligibleForRanking: result.eligibleForRanking,

        result,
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
