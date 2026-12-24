import mongoose, { Schema, type Model } from "mongoose";

import type { SearchTaskRecord } from "@/types/search-task";

const marketSummarySchema = new Schema(
  {
    market: { type: String, required: true },
    marketName: { type: String, required: true },
    shoppingCount: { type: Number, required: true },
    organicCount: { type: Number, required: true },
    shoppingSucceeded: { type: Boolean, required: true },
    organicSucceeded: { type: Boolean, required: true },
    errors: { type: [String], default: [] },
  },
  { _id: false },
);

const searchTaskSchema = new Schema<SearchTaskRecord>(
  {
    query: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    ingestionStatus: {
      type: String,
      enum: ["pending", "running", "completed", "partial"],
      default: "pending",
    },

    ingestionCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    markets: {
      type: [String],
      required: true,
    },

    resultCount: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
    },

    includeOrganic: {
      type: Boolean,
      default: false,
    },

    destination: {
      type: String,
      enum: ["SO"],
      default: "SO",
    },

    currency: {
      type: String,
      enum: ["USD"],
      default: "USD",
    },

    status: {
      type: String,
      enum: [
        "queued",
        "planning",
        "searching",
        "ingesting",
        "completed",
        "verifying",
        "failed",
      ],
      default: "queued",
      index: true,
    },
    verificationStatus: {
      type: String,

      enum: ["pending", "running", "completed", "partial"],

      default: "pending",
    },

    verificationCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    verifiedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    rejectedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    stage: {
      type: String,
      enum: [
        "queued",
        "prepare",
        "planning",
        "searching",
        "saving",
        "ingesting",
        "verifying",
        "completed",
        "failed",
      ],
      default: "queued",
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    inngestEventId: {
      type: String,
      default: null,
    },

    products: {
      type: Schema.Types.Mixed,
      default: [],
    },

    organicResults: {
      type: Schema.Types.Mixed,
      default: [],
    },

    marketSummary: {
      type: [marketSummarySchema],
      default: [],
    },

    productCount: {
      type: Number,
      default: 0,
    },

    organicCount: {
      type: Number,
      default: 0,
    },

    lastError: {
      type: String,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
    collection: "search_tasks",
  },
);

searchTaskSchema.index({
  createdAt: -1,
});

searchTaskSchema.index({
  status: 1,
  updatedAt: -1,
});

const SearchTaskModel: Model<SearchTaskRecord> =
  mongoose.models.SearchTask ||
  mongoose.model<SearchTaskRecord>("SearchTask", searchTaskSchema);

export default SearchTaskModel;
