"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  Globe2,
  History,
  LoaderCircle,
  MapPin,
  PackageSearch,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  X,
  Zap,
} from "lucide-react";

import { APP_CONFIG } from "@/lib/config/app";

const HISTORY_KEY = "pryzo-ai-search-history-v1";
const MAX_HISTORY_ITEMS = 10;

interface SearchHistoryItem {
  taskId: string;
  query: string;
  createdAt: string;
}

interface ApiResponse {
  success?: boolean;
  taskId?: string;
  message?: string;
  error?: string;
}

const quickSearches = [
  "iPhone 16",
  "Samsung Galaxy S25",
  "MacBook Air M4",
  "Sony WH-1000XM5",
];

const features = [
  {
    icon: Globe2,
    title: "Worldwide Discovery",
    description:
      "Discover matching products from online stores across multiple markets.",
    number: "01",
  },
  {
    icon: TrendingDown,
    title: "Smart Price Comparison",
    description:
      "Compare product prices and find the cheapest matching offers.",
    number: "02",
  },
  {
    icon: ShieldCheck,
    title: "Price Verification",
    description:
      "Review product information, source pages and verification results.",
    number: "03",
  },
  {
    icon: MapPin,
    title: "Somalia Shipping",
    description:
      "See shipping information separately, with verified and estimated costs clearly distinguished.",
    number: "04",
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHistoryItem(value: unknown): value is SearchHistoryItem {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.taskId === "string" &&
    /^[a-f\d]{24}$/i.test(value.taskId) &&
    typeof value.query === "string" &&
    typeof value.createdAt === "string"
  );
}

const EMPTY_HISTORY: SearchHistoryItem[] = [];
const HISTORY_EVENT = "pryzo:history-change";

let cachedHistoryRaw: string | null | undefined;
let cachedHistory: SearchHistoryItem[] = EMPTY_HISTORY;

function getHistorySnapshot(): SearchHistoryItem[] {
  if (typeof window === "undefined") {
    return EMPTY_HISTORY;
  }

  let raw: string | null;

  try {
    raw = window.localStorage.getItem(HISTORY_KEY);
  } catch {
    return EMPTY_HISTORY;
  }

  if (raw === cachedHistoryRaw) {
    return cachedHistory;
  }

  cachedHistoryRaw = raw;

  if (!raw) {
    cachedHistory = EMPTY_HISTORY;
    return cachedHistory;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    cachedHistory = Array.isArray(parsed)
      ? parsed.filter(isHistoryItem).slice(0, MAX_HISTORY_ITEMS)
      : EMPTY_HISTORY;
  } catch {
    cachedHistory = EMPTY_HISTORY;
  }

  return cachedHistory;
}

function getServerHistorySnapshot(): SearchHistoryItem[] {
  return EMPTY_HISTORY;
}

function subscribeToHistory(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleStorageChange(event: StorageEvent) {
    if (event.key === HISTORY_KEY || event.key === null) {
      cachedHistoryRaw = undefined;
      onStoreChange();
    }
  }

  window.addEventListener("storage", handleStorageChange);
  window.addEventListener(HISTORY_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", handleStorageChange);
    window.removeEventListener(HISTORY_EVENT, onStoreChange);
  };
}

function saveHistory(items: SearchHistoryItem[]) {
  cachedHistory = items;

  const serialized = JSON.stringify(items);
  cachedHistoryRaw = serialized;

  try {
    localStorage.setItem(HISTORY_KEY, serialized);
  } catch (error) {
    console.error("Unable to save search history:", error);
  }

  window.dispatchEvent(new Event(HISTORY_EVENT));
}

function clearSavedHistory() {
  cachedHistory = EMPTY_HISTORY;
  cachedHistoryRaw = null;

  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (error) {
    console.error("Unable to clear search history:", error);
  }

  window.dispatchEvent(new Event(HISTORY_EVENT));
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function Home() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const history = useSyncExternalStore(
    subscribeToHistory,
    getHistorySnapshot,
    getServerHistorySnapshot,
  );

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      setErrorMessage("Please enter a product name.");
      return;
    }

    if (isSearching) {
      return;
    }

    setIsSearching(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/search/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          query: normalizedQuery,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);

      if (
        !response.ok ||
        !isRecord(payload) ||
        payload.success !== true ||
        typeof payload.taskId !== "string" ||
        !/^[a-f\d]{24}$/i.test(payload.taskId)
      ) {
        const apiResponse = isRecord(payload) ? (payload as ApiResponse) : null;

        throw new Error(
          apiResponse?.message ||
            apiResponse?.error ||
            "Unable to start your product search. Please try again.",
        );
      }

      const newHistoryItem: SearchHistoryItem = {
        taskId: payload.taskId,
        query: normalizedQuery,
        createdAt: new Date().toISOString(),
      };

      const updatedHistory = [
        newHistoryItem,
        ...history.filter((item) => item.taskId !== newHistoryItem.taskId),
      ].slice(0, MAX_HISTORY_ITEMS);

      saveHistory(updatedHistory);

      router.push(`/search/${newHistoryItem.taskId}`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );

      setIsSearching(false);
    }
  }

  function removeHistoryItem(taskId: string) {
    const updatedHistory = history.filter((item) => item.taskId !== taskId);

    saveHistory(updatedHistory);
  }
  function clearHistory() {
    clearSavedHistory();
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f9fc] text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg shadow-slate-900/10">
              <Sparkles className="h-5 w-5" />
            </div>

            <div>
              <span className="block text-lg font-extrabold tracking-tight">
                {APP_CONFIG.name}
              </span>
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-slate-400">
                INTELLIGENT SHOPPING
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link
              href="#features"
              className="text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              Features
            </Link>

            <Link
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              How it works
            </Link>

            <Link
              href="#history"
              className="flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              <History className="h-4 w-4" />
              History
            </Link>
          </nav>

          <a
            href="#search"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-slate-900/10 transition hover:bg-slate-800"
          >
            Start searching
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </header>

      {/* Hero */}
      <section
        id="search"
        className="relative overflow-hidden border-b border-slate-200"
      >
        <div className="pointer-events-none absolute top-0 -left-40 h-[500px] w-[500px] rounded-full bg-blue-100/60 blur-3xl" />
        <div className="pointer-events-none absolute top-20 -right-40 h-[450px] w-[450px] rounded-full bg-violet-100/50 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-4 py-2 text-xs font-bold text-blue-700 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-blue-600" />
              AI-POWERED WORLDWIDE PRODUCT SEARCH
            </div>

            <h1 className="max-w-3xl text-4xl leading-[1.12] font-extrabold tracking-[-0.045em] sm:text-5xl md:text-6xl">
              Find better deals.
              <span className="mt-2 block text-blue-600">
                Make smarter purchases.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
              Search products across online stores, compare prices, verify
              listings and discover the best available offers with Pryzo AI.
            </p>

            {/* Search Form */}
            <form onSubmit={handleSearch} className="mt-10 max-w-2xl">
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/5 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
                  <Search className="h-5 w-5 shrink-0 text-slate-400" />

                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="What product are you looking for?"
                    autoComplete="off"
                    maxLength={120}
                    required
                    disabled={isSearching}
                    className="h-12 w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 sm:text-base"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSearching || !query.trim()}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSearching ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Searching...
                    </>
                  ) : (
                    <>
                      Search products
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {errorMessage}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold text-slate-400">
                  Try:
                </span>

                {quickSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      setErrorMessage("");
                    }}
                    disabled={isSearching}
                    className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Worldwide discovery
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Prices displayed in USD
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Somalia delivery destination
              </span>
            </div>
          </div>

          {/* Search Overview */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-5 rounded-[35px] bg-gradient-to-br from-blue-200/50 to-violet-200/50 blur-2xl" />

            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl shadow-slate-900/10">
              <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                <div>
                  <p className="text-xs font-bold tracking-[0.15em] text-slate-400 uppercase">
                    Search preferences
                  </p>
                  <h2 className="mt-2 text-xl font-bold tracking-tight">
                    Your buying brief
                  </h2>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <Zap className="h-5 w-5" />
                </div>
              </div>

              <div className="space-y-5 py-7">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <Globe2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Market coverage</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Discover worldwide offers
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">Global</span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        Delivery destination
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Shipping information
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">Somalia</span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                      <TrendingDown className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Price comparison</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Cheapest matching offers
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">Top 10</span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                      <BarChart3 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Display currency</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Standardized price results
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">USD ($)</span>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950 p-5 text-white">
                <div className="flex items-center gap-2 text-blue-300">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-bold tracking-wide">
                    SMARTER SHOPPING
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Compare product prices separately from shipping. Only verified
                  Somalia shipping is included in delivered-cost rankings.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search History */}
      <section id="history" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-blue-600">
              <History className="h-4 w-4" />
              YOUR SEARCH ACTIVITY
            </div>

            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Recent searches
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-7 text-slate-500">
              Continue where you left off. Your recent product searches are
              saved in this browser.
            </p>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:self-auto"
            >
              <Trash2 className="h-4 w-4" />
              Clear history
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="mt-9 flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Clock3 className="h-7 w-7" />
            </div>

            <h3 className="mt-5 text-lg font-bold">
              Your search history starts here
            </h3>

            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              Your searches will appear here after you search for a product. You
              can return to previous results anytime.
            </p>

            <a
              href="#search"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Search a product
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        ) : (
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => (
              <article
                key={item.taskId}
                className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <PackageSearch className="h-5 w-5" />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeHistoryItem(item.taskId)}
                    aria-label={`Remove ${item.query} from history`}
                    title="Remove from history"
                    className="rounded-lg p-2 text-slate-300 opacity-100 transition hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="mt-5 line-clamp-2 min-h-12 text-base leading-6 font-bold">
                  {item.query}
                </h3>

                <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                  <Clock3 className="h-3.5 w-3.5" />
                  {formatDate(item.createdAt)}
                </p>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Link
                    href={`/search/${item.taskId}`}
                    className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 transition hover:text-blue-800"
                  >
                    Open search results
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Features */}
      <section
        id="features"
        className="border-y border-slate-200 bg-white py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700">
              <Sparkles className="h-4 w-4" />
              THE PRYZO ADVANTAGE
            </div>

            <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Everything you need to shop smarter.
            </h2>

            <p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">
              From worldwide product discovery to price verification, Pryzo AI
              brings the important information together.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <article
                  key={feature.number}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-slate-900/5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-blue-600 group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>

                    <span className="text-xs font-bold tracking-widest text-slate-300">
                      {feature.number}
                    </span>
                  </div>

                  <h3 className="mt-7 text-base font-bold">{feature.title}</h3>

                  <p className="mt-3 text-sm leading-7 text-slate-500">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24"
      >
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <Zap className="h-4 w-4" />
              SIMPLE PROCESS
            </div>

            <h2 className="mt-5 text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
              Three steps to a smarter purchase.
            </h2>

            <p className="mt-5 text-sm leading-8 text-slate-500">
              Pryzo AI coordinates its product research workflow to help you
              discover offers and compare the information that matters before
              making a purchase.
            </p>

            <a
              href="#search"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              Start your search
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="space-y-4">
            {[
              {
                number: "01",
                title: "Search for a product",
                description:
                  "Enter the product name you want to find across worldwide online stores.",
                icon: Search,
              },
              {
                number: "02",
                title: "Analyze and verify offers",
                description:
                  "Product information, price data and source listings are collected and reviewed.",
                icon: ShieldCheck,
              },
              {
                number: "03",
                title: "Compare the best deals",
                description:
                  "Review the cheapest product prices and separately identified verified delivery costs.",
                icon: BarChart3,
              },
            ].map((step) => {
              const Icon = step.icon;

              return (
                <div
                  key={step.number}
                  className="flex gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[10px] font-extrabold tracking-widest text-blue-600">
                        STEP {step.number}
                      </span>

                      <h3 className="text-base font-bold">{step.title}</h3>
                    </div>

                    <p className="mt-2 text-sm leading-7 text-slate-500">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-20 sm:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-slate-950 px-7 py-14 text-center text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -top-32 -left-20 h-72 w-72 rounded-full bg-blue-600/30 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -bottom-32 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />

          <div className="relative">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <Sparkles className="h-6 w-6 text-blue-300" />
            </div>

            <h2 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Ready to find a better deal?
            </h2>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-300">
              Start searching with Pryzo AI and compare available product offers
              from around the world.
            </p>

            <a
              href="#search"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-blue-50"
            >
              Find my product
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-5 py-9 sm:px-8 md:flex-row md:items-center">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Sparkles className="h-4 w-4" />
            </div>

            <span className="font-bold">{APP_CONFIG.name}</span>
          </Link>

          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} {APP_CONFIG.name}. All rights reserved.
          </p>

          <p className="text-xs font-medium text-slate-500">
            Search smarter. Compare better. Buy cheaper.
          </p>
        </div>
      </footer>
    </main>
  );
}
