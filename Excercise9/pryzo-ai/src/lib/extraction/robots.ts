import robotsParser from "robots-parser";

import { safeFetchText } from "@/lib/extraction/http-fetch";

const USER_AGENT = process.env.INGESTION_USER_AGENT || "PryzoAI/0.1";

interface RobotsCacheEntry {
  allowed: (url: string) => boolean;
  expiresAt: number;
}

const robotsCache = new Map<string, RobotsCacheEntry>();

const ROBOTS_CACHE_TTL = 30 * 60 * 1000;

export async function isAllowedByRobots(pageUrl: string): Promise<boolean> {
  let page: URL;

  try {
    page = new URL(pageUrl);
  } catch {
    return false;
  }

  const origin = page.origin;

  const cached = robotsCache.get(origin);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.allowed(page.toString());
  }

  const robotsUrl = new URL("/robots.txt", origin).toString();

  try {
    const response = await safeFetchText(robotsUrl, {
      maxBytes: 256_000,
      timeoutMs: 10_000,
      maxRedirects: 2,
      accept: "text/plain,*/*;q=0.1",
    });

    // Explicitly missing robots.txt.
    if (response.status === 404 || response.status === 410) {
      const entry: RobotsCacheEntry = {
        allowed: () => true,
        expiresAt: Date.now() + ROBOTS_CACHE_TTL,
      };

      robotsCache.set(origin, entry);

      return true;
    }

    // Be conservative when robots.txt cannot be read.
    if (response.status < 200 || response.status >= 300) {
      return false;
    }

    const parser = robotsParser(robotsUrl, response.body);

    const entry: RobotsCacheEntry = {
      allowed: (url) => parser.isAllowed(url, USER_AGENT) !== false,

      expiresAt: Date.now() + ROBOTS_CACHE_TTL,
    };

    robotsCache.set(origin, entry);

    return entry.allowed(page.toString());
  } catch {
    // Fail closed when the robots policy cannot be checked.
    return false;
  }
}
