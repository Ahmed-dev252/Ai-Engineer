import mongoose, { Types } from "mongoose";

import RankingRecordModel from "@/models/RankingRecord";

import { rankingResultSchema } from "@/schemas/ranking.schema";

import type { RankingResult } from "@/types/ranking";

let connectionPromise: Promise<typeof mongoose> | null = null;

async function ensureDatabaseConnection(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  connectionPromise ??= mongoose.connect(uri, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 10_000,
  });

  try {
    await connectionPromise;
  } catch (error) {
    connectionPromise = null;
    throw error;
  }
}

export async function saveRankingRecord(taskId: string, result: RankingResult) {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new Error("Invalid ranking task ID.");
  }

  const validatedResult = rankingResultSchema.parse(result);

  await ensureDatabaseConnection();

  return RankingRecordModel.findOneAndUpdate(
    {
      taskId: new Types.ObjectId(taskId),
    },
    {
      $set: {
        taskId: new Types.ObjectId(taskId),

        destination: validatedResult.destination,
        currency: validatedResult.currency,

        status: validatedResult.status,

        result: validatedResult,
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    },
  );
}

export async function getRankingRecord(
  taskId: string,
): Promise<RankingResult | null> {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new Error("Invalid ranking task ID.");
  }

  await ensureDatabaseConnection();

  const record = await RankingRecordModel.findOne({
    taskId: new Types.ObjectId(taskId),
  }).lean();

  if (!record) {
    return null;
  }

  return rankingResultSchema.parse(record.result);
}
