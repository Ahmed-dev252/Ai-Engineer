import mongoose, { Schema, type Model, type Types } from "mongoose";

import type {
  VerificationResult,
  VerificationStatus,
} from "@/types/verification";

export interface VerificationRecordDocument {
  taskId: Types.ObjectId;

  sourceUrl: string;

  candidateTitle: string;

  seller: string | null;

  market: string;

  verificationStatus: VerificationStatus;

  eligibleForRanking: boolean;

  result: VerificationResult;

  createdAt?: Date;

  updatedAt?: Date;
}

const verificationRecordSchema = new Schema<VerificationRecordDocument>(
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

    verificationStatus: {
      type: String,
      enum: ["verified", "needs_review", "rejected"],
      required: true,
      index: true,
    },

    eligibleForRanking: {
      type: Boolean,
      default: false,
      index: true,
    },

    result: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "verification_records",
  },
);

verificationRecordSchema.index(
  {
    taskId: 1,
    sourceUrl: 1,
  },
  {
    unique: true,
  },
);

verificationRecordSchema.index({
  taskId: 1,
  eligibleForRanking: 1,
  "result.sourcePrice.amount": 1,
});

const VerificationRecordModel: Model<VerificationRecordDocument> =
  mongoose.models.VerificationRecord ||
  mongoose.model<VerificationRecordDocument>(
    "VerificationRecord",
    verificationRecordSchema,
  );

export default VerificationRecordModel;
