import { chromium } from "playwright";

import { assertPublicHttpUrl } from "@/lib/security/url-safety";

const MAX_NAVIGATION_TIME = 15_000;

export async function renderProductPage(pageUrl: string): Promise<string> {
  const safeUrl = await assertPublicHttpUrl(pageUrl);

  const browser = await chromium.launch({
    headless: true,
  });

  try {
    const context = await browser.newContext({
      userAgent: process.env.INGESTION_USER_AGENT || "PryzoAI/0.1",

      javaScriptEnabled: true,
    });

    const page = await context.newPage();

    page.setDefaultNavigationTimeout(MAX_NAVIGATION_TIME);

    // Only allow requests to the original page origin.
    // This blocks cross-origin subresources and redirects.
    await page.route("**/*", async (route) => {
      const requestUrl = route.request().url();

      try {
        const parsed = new URL(requestUrl);

        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          await route.abort();
          return;
        }

        if (parsed.origin !== safeUrl.origin) {
          await route.abort();
          return;
        }

        await assertPublicHttpUrl(requestUrl);

        await route.continue();
      } catch {
        await route.abort();
      }
    });

    await page.goto(safeUrl.toString(), {
      waitUntil: "domcontentloaded",
      timeout: MAX_NAVIGATION_TIME,
    });

    // Allow client-side product data to render.
    await page.waitForTimeout(1000);

    return await page.content();
  } finally {
    await browser.close();
  }
}
