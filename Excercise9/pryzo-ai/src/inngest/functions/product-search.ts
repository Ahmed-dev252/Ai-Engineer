import { inngest } from "@/inngest/client";

import { productSearchRequested } from "@/inngest/events";

import { searchProductsAcrossMarkets } from "@/lib/providers/product-search";

import { updateSearchTask } from "@/lib/db/search-task";

import type { ProductSearchRequested } from "@/inngest/events";

import { APP_CONFIG } from "@/lib/config/app";

import { ingestProductPage } from "@/agents/ingestion/agent";

import { saveIngestionRecord } from "@/lib/db/ingestion";

import { verifyProductCandidate } from "@/agents/verification/agent";

import { getIngestionRecord } from "@/lib/db/ingestion";

import { saveVerificationRecord } from "@/lib/db/verification";

import { runRankingAgent } from "@/agents/ranking/agent";

import { saveRankingRecord } from "@/lib/db/ranking";

export const productSearchWorkflow = inngest.createFunction(
  {
    id: "pryzo-product-search",

    name: "Pryzo Product Search",

    triggers: [productSearchRequested],

    retries: 2,

    concurrency: {
      limit: 2,
    },

    onFailure: async ({ error, event, step }) => {
      const originalEvent = event.data.event as {
        data?: ProductSearchRequested;
      };

      const taskId = originalEvent.data?.taskId;

      if (!taskId) {
        return;
      }

      await step.run("mark-search-task-failed", async () => {
        await updateSearchTask(taskId, {
          status: "failed",
          stage: "failed",
          progress: 100,
          lastError: error.message,
          completedAt: new Date(),
        });
      });
    },
  },

  async ({ event, step }) => {
    const { taskId, query, markets, resultCount, includeOrganic } = event.data;

    // STEP 1: Mark the task as planning.

    await step.run("mark-search-planning", async () => {
      await updateSearchTask(taskId, {
        status: "planning",
        stage: "planning",
        progress: 10,
        startedAt: new Date(),
        lastError: undefined,
      });

      return {
        taskId,
        status: "planning",
      };
    });

    // STEP 2: Prepare a deterministic search plan.

    const searchPlan = await step.run("prepare-search-plan", async () => {
      const cleanQuery = query.trim();

      if (cleanQuery.length < 3) {
        throw new Error("Search query must contain at least 3 characters.");
      }

      return {
        query: cleanQuery,

        markets,

        resultCount,

        includeOrganic,

        destination: "SO" as const,

        currency: "USD" as const,

        condition: "new" as const,
      };
    });

    // STEP 3: Update search status.

    await step.run("mark-search-running", async () => {
      await updateSearchTask(taskId, {
        status: "searching",
        stage: "searching",
        progress: 35,
      });

      return {
        status: "searching",
      };
    });

    // STEP 4: Execute Serper searches.

    const searchResult = await step.run("execute-serper-search", async () => {
      const result = await searchProductsAcrossMarkets({
        query: searchPlan.query,

        markets: searchPlan.markets,

        resultCount: searchPlan.resultCount,

        includeOrganic: searchPlan.includeOrganic,
      });

      const allShoppingFailed = result.marketSummary.every(
        (market) => !market.shoppingSucceeded,
      );

      if (allShoppingFailed) {
        throw new Error("Shopping search failed in all selected markets.");
      }

      return result;
    });

    // STEP 5: Update progress before saving.

    await step.run("mark-search-saving", async () => {
      await updateSearchTask(taskId, {
        stage: "saving",
        progress: 85,
      });

      return {
        status: "saving",
      };
    });

    // STEP 6: Persist search results.

    await step.run("save-search-results", async () => {
      await updateSearchTask(taskId, {
        status: "ingesting",

        stage: "ingesting",

        progress: 55,

        products: searchResult.products,

        organicResults: searchResult.organicResults,

        marketSummary: searchResult.marketSummary,

        productCount: searchResult.products.length,

        organicCount: searchResult.organicResults.length,

        ingestionStatus: "running",

        ingestionCount: 0,

        lastError: undefined,
      });

      return {
        saved: true,

        productCount: searchResult.products.length,
      };
    });

    // STEP 7: Select product URLs for ingestion.

    const candidates = searchResult.products.slice(
      0,
      APP_CONFIG.search.maxIngestionUrls,
    );

    // STEP 8: Ingest each product page as its own durable step.

    const ingestionResults = await Promise.all(
      candidates.map((candidate, index) =>
        step.run(`ingest-product-page-${index + 1}`, async () => {
          const result = await ingestProductPage(candidate.productUrl);

          await saveIngestionRecord(taskId, candidate, result);

          return {
            sourceUrl: candidate.productUrl,

            status: result.status,

            hasExtractedData: Boolean(result.data),
          };
        }),
      ),
    );

    // STEP 9: Calculate ingestion summary.

    const extractedCount = ingestionResults.filter(
      (item) => item.status === "extracted",
    ).length;

    const partialCount = ingestionResults.filter(
      (item) => item.status === "partial",
    ).length;

    const blockedCount = ingestionResults.filter(
      (item) => item.status === "blocked",
    ).length;

    const failedCount = ingestionResults.filter(
      (item) => item.status === "failed",
    ).length;

    // STEP 10: Finish ingestion summary & start verification.

    await step.run("mark-verification-running", async () => {
      await updateSearchTask(taskId, {
        status: "verifying",

        stage: "verifying",

        progress: 75,

        ingestionStatus:
          blockedCount > 0 || failedCount > 0 || partialCount > 0
            ? "partial"
            : "completed",

        ingestionCount: ingestionResults.length,

        verificationStatus: "running",

        verificationCount: 0,

        verifiedCount: 0,

        reviewCount: 0,

        rejectedCount: 0,
      });

      return {
        status: "verifying",
      };
    });

    // STEP 11: Verify each ingested product.

    const verificationResults = await Promise.all(
      candidates.map((candidate, index) =>
        step.run(`verify-product-${index + 1}`, async () => {
          const extracted = await getIngestionRecord(
            taskId,
            candidate.productUrl,
          );

          const result = await verifyProductCandidate(candidate, extracted);

          await saveVerificationRecord(taskId, candidate, result);

          return {
            sourceUrl: candidate.productUrl,

            status: result.verificationStatus,

            eligibleForRanking: result.eligibleForRanking,

            verification: result,

            // Preserve shipping evidence extracted from the product page.
            shippingEvidence: extracted?.shippingOptions ?? [],
          };
        }),
      ),
    );

    // STEP 12: Calculate verification totals.

    const verifiedCount = verificationResults.filter(
      (item) => item.status === "verified",
    ).length;

    const reviewCount = verificationResults.filter(
      (item) => item.status === "needs_review",
    ).length;

    const rejectedCount = verificationResults.filter(
      (item) => item.status === "rejected",
    ).length;

    const shippingEvidenceCount = verificationResults.reduce(
      (total, item) => total + item.shippingEvidence.length,
      0,
    );

    // STEP 13: Finish verification and prepare ranking.

    await step.run("mark-verification-finished", async () => {
      await updateSearchTask(taskId, {
        status: "verifying",
        stage: "verifying",
        progress: 90,

        verificationStatus:
          reviewCount > 0 || rejectedCount > 0 ? "partial" : "completed",

        verificationCount: verificationResults.length,

        verifiedCount,
        reviewCount,
        rejectedCount,
      });

      return {
        status: "verification-finished",
        verificationCount: verificationResults.length,
      };
    });

    // STEP 14: Prepare ranking candidates.
    //
    // The current ingestion structure does not yet provide
    // structured, verified shipping evidence for Somalia.
    // Therefore shippingEvidence is deliberately null.

    const rankingCandidates = verificationResults.map((item, index) => ({
      product: candidates[index],

      verification: item.verification,

      shippingEvidence: item.shippingEvidence,
    }));
    // STEP 15: Run Analysis and Ranking Agents.

    const rankingResult = await step.run(
      "analyze-and-rank-products",
      async () => {
        const result = await runRankingAgent(taskId, rankingCandidates, 10);

        await saveRankingRecord(taskId, result);

        return result;
      },
    );

    // STEP 16: Complete the search task only after ranking
    // has been generated and saved successfully.

    await step.run("mark-search-completed", async () => {
      await updateSearchTask(taskId, {
        status: "completed",
        stage: "completed",
        progress: 100,
        completedAt: new Date(),
      });

      return {
        completed: true,
        rankingSaved: true,
      };
    });

    // Final workflow result.

    return {
      success: true,

      taskId,

      status: "completed",

      query: searchPlan.query,

      search: {
        productCount: searchResult.products.length,

        organicCount: searchResult.organicResults.length,
      },

      ingestion: {
        attempted: ingestionResults.length,

        extracted: extractedCount,

        partial: partialCount,

        blocked: blockedCount,

        failed: failedCount,
      },

      verification: {
        attempted: verificationResults.length,

        verified: verifiedCount,

        needsReview: reviewCount,

        rejected: rejectedCount,
      },

      shipping: {
        evidenceFound: shippingEvidenceCount,
      },

      marketSummary: searchResult.marketSummary,

      ranking: {
        status: rankingResult.status,

        totalAnalyzed: rankingResult.totalAnalyzed,

        skipped: rankingResult.skippedCount,

        conversionFailures: rankingResult.conversionFailureCount,

        duplicates: rankingResult.duplicateCount,

        productPriceTop10: rankingResult.productPriceRanking,

        deliveredCostTop10: rankingResult.deliveredCostRanking,

        comparisons: rankingResult.comparisons,
      },
    };
  },
);
