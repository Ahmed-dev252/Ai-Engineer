"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowRight,
  LoaderCircle,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SearchResponse {
  success?: boolean;
  taskId?: string;
  message?: string;
}

function isSearchResponse(
  value: unknown,
): value is SearchResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function ProductSearchForm() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanQuery = query.trim();

    setError(null);

    if (cleanQuery.length < 3) {
      setError("Please enter at least 3 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/search/start", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          query: cleanQuery,
          resultCount: 10,
          includeOrganic: false,
        }),
      });

      const payload: unknown = await response
        .json()
        .catch(() => null);

      if (
        !response.ok ||
        !isSearchResponse(payload) ||
        payload.success !== true ||
        typeof payload.taskId !== "string"
      ) {
        const message =
          isSearchResponse(payload) &&
          typeof payload.message === "string"
            ? payload.message
            : "Unable to start product search. Please try again.";

        throw new Error(message);
      }

      router.push(
        `/search/${encodeURIComponent(payload.taskId)}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred.",
      );

      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto mt-10 w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="bg-card flex flex-col gap-3 rounded-2xl border p-3 shadow-lg shadow-black/5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2" />

          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);

              if (error) {
                setError(null);
              }
            }}
            disabled={isSubmitting}
            placeholder="e.g. iPhone 16 Pro 256GB"
            className="h-12 border-0 pl-12 shadow-none focus-visible:ring-0"
            aria-label="Product search"
            aria-invalid={Boolean(error)}
            autoComplete="off"
            maxLength={200}
          />
        </div>

        <Button
          type="submit"
          disabled={isSubmitting || query.trim().length < 3}
          className="h-12 px-6"
        >
          {isSubmitting ? (
            <>
              Searching
              <LoaderCircle className="ml-2 h-4 w-4 animate-spin" />
            </>
          ) : (
            <>
              Search Products
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-left text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

          <p>{error}</p>
        </div>
      )}

      <p className="text-muted-foreground mt-4 text-center text-xs">
        Search products across configured worldwide markets.
        All displayed prices are in USD.
      </p>
    </div>
  );
}