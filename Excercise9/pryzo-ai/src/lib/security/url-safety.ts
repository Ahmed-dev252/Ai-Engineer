import { lookup } from "node:dns/promises";

import ipaddr from "ipaddr.js";

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".test",
  ".invalid",
  ".example",
  ".onion",
];

function assertPublicIp(address: string): void {
  if (!ipaddr.isValid(address)) {
    throw new Error("Invalid IP address.");
  }

  const parsed = ipaddr.process(address);

  // Only globally routable unicast addresses are allowed.
  if (parsed.range() !== "unicast") {
    throw new Error("Private or reserved IP address blocked.");
  }
}

export async function assertPublicHttpUrl(input: string): Promise<URL> {
  let url: URL;

  try {
    url = new URL(input);
  } catch {
    throw new Error("Invalid URL.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only HTTP and HTTPS URLs are allowed.");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are blocked.");
  }

  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new Error("Non-standard ports are blocked.");
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  if (!hostname || hostname.length > 253) {
    throw new Error("Invalid hostname.");
  }

  if (
    hostname === "localhost" ||
    BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw new Error("Local or reserved hostname blocked.");
  }

  // Handle direct IP addresses.
  if (ipaddr.isValid(hostname)) {
    assertPublicIp(hostname);

    return url;
  }

  // Validate every resolved address.
  // A domain resolving to even one private IP is rejected.
  let records;

  try {
    records = await lookup(hostname, {
      all: true,
      verbatim: true,
    });
  } catch {
    throw new Error("Unable to resolve website hostname.");
  }

  if (records.length === 0) {
    throw new Error("Website hostname has no IP address.");
  }

  for (const record of records) {
    assertPublicIp(record.address);
  }

  return url;
}
