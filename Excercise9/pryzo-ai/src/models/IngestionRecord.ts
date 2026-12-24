import mongoose, { Schema, type Model, type Types } from "mongoose";

import type { IngestionStatus, ProductPageData } from "@/types/ingestion";

export interface IngestionRecordDocument {
  taskId: Types.ObjectId;

  sourceUrl: string;

  candidateTitle: string;

  seller: string | null;

  market: string;

  status: IngestionStatus;

  extractedData: ProductPageData | null;

  error: string | null;

  fetchedAt: Date;

  createdAt?: Date;

  updatedAt?: Date;
}

const ingestionRecordSchema = new Schema<IngestionRecordDocument>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "SearchTask",
      index: true,
    },

    sourceUrl: {
      type: String,
      required: true,
    },

    candidateTitle: {
      type: String,
      required: true,
    },

    seller: {
      type: String,
      default: null,
    },

    market: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["extracted", "partial", "blocked", "failed"],
      required: true,
    },

    extractedData: {
      type: Schema.Types.Mixed,
      default: null,
    },

    error: {
      type: String,
      default: null,
    },

    fetchedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: "ingestion_records",
  },
);

// Prevent duplicate records for the same task and URL.
ingestionRecordSchema.index(
  {
    taskId: 1,
    sourceUrl: 1,
  },
  {
    unique: true,
  },
);

ingestionRecordSchema.index({
  taskId: 1,
  status: 1,
});

const IngestionRecordModel: Model<IngestionRecordDocument> =
  mongoose.models.IngestionRecord ||
  mongoose.model<IngestionRecordDocument>(
    "IngestionRecord",
    ingestionRecordSchema,
  );

export default IngestionRecordModel;
