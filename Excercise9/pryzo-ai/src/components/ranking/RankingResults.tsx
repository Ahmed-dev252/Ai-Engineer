"use client";

import { useEffect, useState } from "react";

import type { RankedProduct, RankingResult } from "@/types/ranking";

import { rankingResultSchema } from "@/schemas/ranking.schema";

import { formatUSD } from "@/lib/currency/format-usd";

import styles from "./RankingResults.module.css";

interface RankingResultsProps {
  taskId: string;
}

type LoadState =
  | {
      taskId: string;
      status: "loading";
    }
  | {
      taskId: string;
      status: "success";
      data: RankingResult;
    }
  | {
      taskId: string;
      status: "error";
      message: string;
    };

type RankingTab = "product_price" | "delivered_cost";

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 60;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSafeProductUrl(value: string): string | null {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function getShippingLabel(product: RankedProduct): string {
  if (product.shippingStatus === "verified") {
    return product.shippingPriceUSD !== null
      ? `Verified shipping: ${formatUSD(product.shippingPriceUSD)}`
      : "Shipping verified";
  }

  if (product.shippingStatus === "estimated") {
    return product.shippingPriceUSD !== null
      ? `Estimated shipping: ${formatUSD(product.shippingPriceUSD)}`
      : "Shipping estimated";
  }

  return "Shipping to Somalia not confirmed";
}

function ShippingStatus({ product }: { product: RankedProduct }) {
  const status = product.shippingStatus;

  const className =
    status === "verified"
      ? styles.statusVerified
      : status === "estimated"
        ? styles.statusEstimated
        : styles.statusUnknown;

  return (
    <span className={`${styles.shippingStatus} ${className}`}>
      {getShippingLabel(product)}
    </span>
  );
}

function ProductCard({ product }: { product: RankedProduct }) {
  const isDeliveredRanking = product.rankingType === "delivered_cost";

  const safeUrl = getSafeProductUrl(product.productUrl);

  return (
    <article className={styles.productCard}>
      <div className={styles.rankNumber}>#{product.rank}</div>

      <div className={styles.productMain}>
        <div className={styles.productHeading}>
          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.productTitle}
            >
              {product.title}
            </a>
          ) : (
            <span className={styles.productTitle}>{product.title}</span>
          )}

          <span className={styles.market}>{product.market.toUpperCase()}</span>
        </div>

        <div className={styles.seller}>
          {product.seller || "Seller unavailable"}
        </div>

        <ShippingStatus product={product} />

        <div className={styles.priceDetails}>
          <div>
            <span className={styles.priceLabel}>Product price</span>

            <strong>{formatUSD(product.productPriceUSD)}</strong>
          </div>

          {isDeliveredRanking && (
            <div>
              <span className={styles.priceLabel}>Shipping</span>

              <strong>
                {product.shippingPriceUSD !== null
                  ? formatUSD(product.shippingPriceUSD)
                  : "Unavailable"}
              </strong>
            </div>
          )}

          {isDeliveredRanking && (
            <div className={styles.totalPrice}>
              <span className={styles.priceLabel}>Delivered cost</span>

              <strong>
                {product.deliveredCostUSD !== null
                  ? formatUSD(product.deliveredCostUSD)
                  : "Unavailable"}
              </strong>
            </div>
          )}
        </div>
      </div>

      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.viewProduct}
        >
          Visit store
          <span aria-hidden="true">↗</span>
        </a>
      )}
    </article>
  );
}

function ComparisonTable({ result }: { result: RankingResult }) {
  if (result.comparisons.length === 0) {
    return (
      <div className={styles.emptyComparison}>
        No duplicate product groups were found for comparison.
      </div>
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.comparisonTable}>
        <thead>
          <tr>
            <th>Product</th>
            <th>Listings</th>
            <th>Lowest price</th>
            <th>Highest price</th>
            <th>Potential savings</th>
          </tr>
        </thead>

        <tbody>
          {result.comparisons.map((item) => (
            <tr key={item.groupId}>
              <td>
                <strong>{item.title}</strong>

                <small>{item.markets.join(", ").toUpperCase()}</small>
              </td>

              <td>{item.listingCount}</td>

              <td>{formatUSD(item.lowestPriceUSD)}</td>

              <td>{formatUSD(item.highestPriceUSD)}</td>

              <td className={styles.savings}>
                {formatUSD(item.potentialSavingsUSD)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RankingResults({ taskId }: RankingResultsProps) {
  const [tab, setTab] = useState<RankingTab>("product_price");

  const [attempt, setAttempt] = useState(0);

  const [state, setState] = useState<LoadState>({
    taskId: "",
    status: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();

    let timer: ReturnType<typeof setTimeout> | undefined;

    let pollAttempts = 0;

    let cancelled = false;

    async function loadRanking() {
      if (cancelled || controller.signal.aborted) {
        return;
      }

      try {
        const response = await fetch(
          `/api/search/tasks/${encodeURIComponent(taskId)}/ranking`,

          {
            method: "GET",
            cache: "no-store",
            credentials: "same-origin",
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          },
        );

        const payload: unknown = await response.json().catch(() => null);


        // Ranking has not been generated yet.
        if (
          response.status === 404 &&
          isObject(payload) &&
          (payload.message ===
            "Ranking has not been generated for this task." ||
            payload.error === "Ranking has not been generated for this task.")
        ) {
          pollAttempts += 1;

          timer = setTimeout(() => {
            void loadRanking();
          }, POLL_INTERVAL_MS);

          return;
        }

        if (!response.ok) {
          const message =
            isObject(payload) && typeof payload.message === "string"
              ? payload.message
              : isObject(payload) && typeof payload.error === "string"
                ? payload.error
                : "Unable to load ranking results.";

          throw new Error(message);
        }

        if (!isObject(payload) || payload.success !== true) {
          throw new Error("Ranking results could not be verified.");
        }

        const parsed = rankingResultSchema.safeParse(payload.data);

        if (!parsed.success) {
          console.error(
            "[PRYZO] Ranking validation error:",
            parsed.error.flatten(),
          );

          throw new Error(
            "The ranking response has an invalid data structure.",
          );
        }

        if (cancelled) {
          return;
        }

        setState({
          taskId,
          status: "success",
          data: parsed.data,
        });
      } catch (error) {
        if (cancelled || controller.signal.aborted) {
          return;
        }

        setState({
          taskId,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "An unexpected error occurred.",
        });
      }
    }

    if (taskId.trim()) {
      void loadRanking();
    }

    return () => {
      cancelled = true;

      controller.abort();

      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [taskId, attempt]);

  // Invalid task ID.
  if (!taskId.trim()) {
    return (
      <section className={styles.container}>
        <div className={styles.errorState}>
          <h2>Invalid search task</h2>

          <p>A valid search task ID is required.</p>
        </div>
      </section>
    );
  }

  const isCurrentTask = state.taskId === taskId;

  // Loading state.
  if (!isCurrentTask || state.status === "loading") {
    return (
      <section className={styles.container}>
        <div className={styles.loading}>
          <span className={styles.spinner} />

          <p>Searching worldwide stores and analyzing products...</p>
        </div>
      </section>
    );
  }

  // Error state.
  if (state.status === "error") {
    return (
      <section className={styles.container}>
        <div className={styles.errorState}>
          <h2>Unable to load rankings</h2>

          <p>{state.message}</p>

          <button
            type="button"
            onClick={() => {
              setState({
                taskId,
                status: "loading",
              });

              setAttempt((value) => value + 1);
            }}
            className={styles.retryButton}
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  // Successful ranking response.
  const result = state.data;

  const products =
    tab === "product_price"
      ? result.productPriceRanking
      : result.deliveredCostRanking;

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>PRYZO AI PRODUCT ANALYSIS</p>

          <h1>Product rankings</h1>

          <p className={styles.subtitle}>
            Compare verified products from worldwide markets. All displayed
            prices are in USD.
          </p>
        </div>

        <span className={styles.currencyBadge}>USD $</span>
      </header>

      {result.status === "partial" && (
        <div className={styles.partialNotice}>
          Some products could not be fully analyzed. Products without successful
          USD conversion were excluded.
        </div>
      )}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span>Analyzed products</span>
          <strong>{result.totalAnalyzed}</strong>
        </div>

        <div className={styles.summaryCard}>
          <span>Duplicates</span>
          <strong>{result.duplicateCount}</strong>
        </div>

        <div className={styles.summaryCard}>
          <span>Skipped products</span>
          <strong>{result.skippedCount}</strong>
        </div>

        <div className={styles.summaryCard}>
          <span>Conversion failures</span>
          <strong>{result.conversionFailureCount}</strong>
        </div>
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          aria-pressed={tab === "product_price"}
          className={tab === "product_price" ? styles.activeTab : styles.tab}
          onClick={() => setTab("product_price")}
        >
          Cheapest products
          <span>{result.productPriceRanking.length}</span>
        </button>

        <button
          type="button"
          aria-pressed={tab === "delivered_cost"}
          className={tab === "delivered_cost" ? styles.activeTab : styles.tab}
          onClick={() => setTab("delivered_cost")}
        >
          Delivered to Somalia
          <span>{result.deliveredCostRanking.length}</span>
        </button>
      </div>

      <div className={styles.resultsHeading}>
        <div>
          <h2>
            {tab === "product_price"
              ? "Top 10 cheapest product prices"
              : "Top 10 delivered costs"}
          </h2>

          <p>
            {tab === "product_price"
              ? "Shipping is displayed separately and may be unknown."
              : "Only products with verified shipping to Somalia are included."}
          </p>
        </div>

        <span className={styles.resultCount}>{products.length} results</span>
      </div>

      {products.length === 0 ? (
        <div className={styles.emptyState}>
          <h3>
            {tab === "product_price"
              ? "No eligible products found"
              : "No verified delivered costs yet"}
          </h3>

          <p>
            {tab === "product_price"
              ? "No products passed the current verification and price checks."
              : "Products will appear here when shipping prices to Somalia are verified."}
          </p>
        </div>
      ) : (
        <div className={styles.productList}>
          {products.map((product) => (
            <ProductCard key={product.productUrl} product={product} />
          ))}
        </div>
      )}

      <section className={styles.comparisonSection}>
        <div className={styles.resultsHeading}>
          <div>
            <h2>Product comparison</h2>

            <p>Compare listings identified as the same product.</p>
          </div>
        </div>

        <ComparisonTable result={result} />
      </section>

      <footer className={styles.footer}>
        <span>Destination: Somalia (SO)</span>

        <span>Currency: USD</span>

        <span>Generated: {new Date(result.createdAt).toISOString()}</span>
      </footer>
    </section>
  );
}
