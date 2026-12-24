import mongoose, { Schema, type Model, type Types } from "mongoose";

import type { RankingResult, RankingStatus } from "@/types/ranking";

export interface RankingRecordDocument {
  taskId: Types.ObjectId;

  destination: "SO";
  currency: "USD";

  status: RankingStatus;

  result: RankingResult;

  createdAt?: Date;
  updatedAt?: Date;
}

const rankingRecordSchema = new Schema<RankingRecordDocument>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "SearchTask",
      unique: true,
      index: true,
    },

    destination: {
      type: String,
      enum: ["SO"],
      required: true,
    },

    currency: {
      type: String,
      enum: ["USD"],
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "completed", "partial", "failed"],
      required: true,
      index: true,
    },

    result: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "ranking_records",
  },
);

rankingRecordSchema.index({
  taskId: 1,
  status: 1,
});

const RankingRecordModel: Model<RankingRecordDocument> =
  mongoose.models.RankingRecord ||
  mongoose.model<RankingRecordDocument>("RankingRecord", rankingRecordSchema);

export default RankingRecordModel;
