import { assertPublicHttpUrl } from "@/lib/security/url-safety";

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  accept?: string;
  beforeRequest?: (url: string) => Promise<boolean>;
}

export interface SafeFetchResult {
  body: string;
  status: number;
  contentType: string;
  finalUrl: string;
}

const USER_AGENT = process.env.INGESTION_USER_AGENT || "PryzoAI/0.1";

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

export async function safeFetchText(
  initialUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const maxBytes =
    options.maxBytes ?? Number(process.env.MAX_HTML_BYTES || 2_000_000);

  const timeoutMs =
    options.timeoutMs ?? Number(process.env.PAGE_FETCH_TIMEOUT_MS || 15_000);

  const maxRedirects =
    options.maxRedirects ?? Number(process.env.MAX_PAGE_REDIRECTS || 4);

  let currentUrl = initialUrl;

  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount++) {
    const safeUrl = await assertPublicHttpUrl(currentUrl);

    if (
      options.beforeRequest &&
      !(await options.beforeRequest(safeUrl.toString()))
    ) {
      throw new Error("Website robots policy disallows this URL.");
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept:
            options.accept ??
            "text/html,application/xhtml+xml,text/plain;q=0.9",
        },
      });

      if (REDIRECT_CODES.has(response.status)) {
        const location = response.headers.get("location");

        await response.body?.cancel();

        if (!location) {
          throw new Error("Redirect is missing its destination.");
        }

        if (redirectCount === maxRedirects) {
          throw new Error("Maximum redirect limit exceeded.");
        }

        const nextUrl = new URL(location, safeUrl);

        if (safeUrl.protocol === "https:" && nextUrl.protocol === "http:") {
          throw new Error("HTTPS downgrade redirect blocked.");
        }

        currentUrl = nextUrl.toString();

        continue;
      }

      const contentLength = Number(response.headers.get("content-length") || 0);

      if (contentLength > maxBytes) {
        await response.body?.cancel();

        throw new Error("Website response is too large.");
      }

      const reader = response.body?.getReader();

      if (!reader) {
        return {
          body: "",
          status: response.status,
          contentType: response.headers.get("content-type") || "",
          finalUrl: safeUrl.toString(),
        };
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          totalBytes += value.byteLength;

          if (totalBytes > maxBytes) {
            await reader.cancel();

            throw new Error("Website response exceeded maximum size.");
          }

          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }

      return {
        body: Buffer.concat(chunks).toString("utf8"),
        status: response.status,
        contentType: response.headers.get("content-type") || "",
        finalUrl: safeUrl.toString(),
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Website request timed out.");
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error("Unable to complete website request.");
}
