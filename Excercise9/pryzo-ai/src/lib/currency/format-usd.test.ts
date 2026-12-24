import {
  describe,
  expect,
  it,
} from "vitest";

import {
  formatUSD,
} from "./format-usd";

describe("USD Formatter", () => {
  it("formats whole dollar amounts", () => {
    expect(formatUSD(1250)).toBe("$1,250.00");
  });

  it("formats decimal amounts", () => {
    expect(formatUSD(99.5)).toBe("$99.50");
  });

  it("formats zero", () => {
    expect(formatUSD(0)).toBe("$0.00");
  });

  it("rejects invalid values", () => {
    expect(formatUSD(Number.NaN)).toBe(
      "Price unavailable",
    );
  });
});