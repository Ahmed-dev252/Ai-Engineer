export function normalizePrice(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid product price.");
  }

  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateDeliveredCost(
  productPriceUSD: number,
  shippingPriceUSD: number,
): number {
  if (
    !Number.isFinite(productPriceUSD) ||
    !Number.isFinite(shippingPriceUSD) ||
    productPriceUSD <= 0 ||
    shippingPriceUSD < 0
  ) {
    throw new Error("Invalid delivered-cost information.");
  }

  return (
    Math.round((productPriceUSD + shippingPriceUSD + Number.EPSILON) * 100) /
    100
  );
}
