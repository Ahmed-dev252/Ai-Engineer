import { createHash } from "node:crypto";

import type { AnalyzedProduct } from "@/types/ranking";

function normalizeIdentity(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getIdentityKey(product: AnalyzedProduct): string {
  const brand = product.brand ? normalizeIdentity(product.brand) : "";

  const title = normalizeIdentity(product.title);

  return `${brand}|${title}`;
}

function createGroupId(key: string): string {
  const hash = createHash("sha256").update(key).digest("hex").slice(0, 16);

  return `dup_${hash}`;
}

export function assignDuplicateGroups(
  products: AnalyzedProduct[],
): AnalyzedProduct[] {
  const groups = new Map<string, AnalyzedProduct[]>();

  for (const product of products) {
    const key = getIdentityKey(product);

    const group = groups.get(key) ?? [];

    group.push(product);

    groups.set(key, group);
  }

  return products.map((product) => {
    const key = getIdentityKey(product);
    const group = groups.get(key) ?? [];

    if (group.length < 2) {
      return {
        ...product,
        duplicateGroupId: null,
      };
    }

    return {
      ...product,
      duplicateGroupId: createGroupId(key),
    };
  });
}

export function countDuplicates(products: AnalyzedProduct[]): number {
  const uniqueIdentities = new Set(products.map(getIdentityKey));

  return Math.max(0, products.length - uniqueIdentities.size);
}
