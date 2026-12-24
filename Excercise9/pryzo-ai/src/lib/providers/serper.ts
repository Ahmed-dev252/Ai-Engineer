import type { SearchMarketCode } from "@/lib/config/markets";

const SERPER_BASE_URL = "https://google.serper.dev";

const REQUEST_TIMEOUT = 15_000;

export interface SerperSearchRequest {
  q: string;
  gl: SearchMarketCode;
  hl: string;
  num: number;
}

export type SerperRawResponse = Record<string, unknown>;

export class SerperApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "SerperApiError";
  }
}

function getApiError(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("error" in data)) {
    return null;
  }

  const error = data.error;

  if (typeof error === "string") {
    return error;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Serper returned an API error.";
}

async function requestSerper(
  endpoint: "shopping" | "search",
  payload: SerperSearchRequest,
): Promise<SerperRawResponse> {
  const apiKey = process.env.SERPER_API_KEY?.trim();

  if (!apiKey) {
    throw new SerperApiError("SERPER_API_KEY is missing.", 503);
  }

  const controller = new AbortController();

  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${SERPER_BASE_URL}/${endpoint}`, {
      method: "POST",

      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },

      body: JSON.stringify(payload),

      cache: "no-store",

      signal: controller.signal,
    });

    const responseText = await response.text();

    let data: unknown;

    try {
      data = JSON.parse(responseText);
    } catch {
      throw new SerperApiError(
        "Serper returned an invalid JSON response.",
        502,
      );
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new SerperApiError("Serper API key is invalid.", 401);
      }

      if (response.status === 429) {
        throw new SerperApiError("Serper rate limit or credits exceeded.", 429);
      }

      throw new SerperApiError(
        `Serper request failed: HTTP ${response.status}.`,
        response.status,
      );
    }

    const apiError = getApiError(data);

    if (apiError) {
      throw new SerperApiError(apiError, 502);
    }

    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      throw new SerperApiError("Serper returned an unexpected response.", 502);
    }

    return data as SerperRawResponse;
  } catch (error) {
    if (error instanceof SerperApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new SerperApiError("Serper request timed out.", 504);
    }

    throw new SerperApiError("Unable to connect to Serper API.", 502);
  } finally {
    clearTimeout(timeout);
  }
}

export function searchShopping(payload: SerperSearchRequest) {
  return requestSerper("shopping", payload);
}

export function searchWeb(payload: SerperSearchRequest) {
  return requestSerper("search", payload);
}
