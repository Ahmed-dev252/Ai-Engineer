import type {
  NormalizedProduct,
  OrganicSearchResult,
  SearchMarketSummary,
} from "@/types/search";

export type SearchTaskStatus =
  | "queued"
  | "planning"
  | "searching"
  | "ingesting"
  | "verifying"
  | "completed"
  | "failed";

export type SearchTaskStage =
  | "queued"
  | "prepare"
  | "planning"
  | "searching"
  | "saving"
  | "ingesting"
  | "verifying"
  | "completed"
  | "failed";

export type IngestionTaskStatus =
  "pending" | "running" | "completed" | "partial";

export type VerificationTaskStatus =
  "pending" | "running" | "completed" | "partial";

export interface SearchTaskRecord {
  query: string;

  markets: string[];

  resultCount: number;

  includeOrganic: boolean;

  destination: "SO";

  currency: "USD";

  status: SearchTaskStatus;

  stage: SearchTaskStage;

  progress: number;

  inngestEventId?: string;

  products: NormalizedProduct[];

  organicResults: OrganicSearchResult[];

  marketSummary: SearchMarketSummary[];

  productCount: number;

  organicCount: number;

  ingestionStatus: IngestionTaskStatus;

  ingestionCount: number;

  verificationStatus: VerificationTaskStatus;

  verificationCount: number;

  verifiedCount: number;

  reviewCount: number;

  rejectedCount: number;

  lastError?: string;

  startedAt?: Date;

  completedAt?: Date;

  createdAt?: Date;

  updatedAt?: Date;
}
