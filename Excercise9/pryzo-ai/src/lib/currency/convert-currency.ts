import { getExchangeRate } from "./exchange-rate";

import type { ExchangeRateSnapshot } from "@/types/ranking";

export interface CurrencyConversionResult {
  originalAmount: number;
  originalCurrency: string;

  convertedAmount: number;
  convertedCurrency: string;

  exchangeRate: number;
  exchangeRateDate: string | null;

  exchangeRateSnapshot: ExchangeRateSnapshot;
}

function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency = "USD",
): Promise<CurrencyConversionResult> {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid currency amount.");
  }

  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    throw new Error("Invalid currency code.");
  }

  const exchange = await getExchangeRate(from, to);

  const convertedAmount = roundMoney(amount * exchange.rate);

  if (!Number.isFinite(convertedAmount)) {
    throw new Error("Currency conversion produced an invalid result.");
  }

  return {
    originalAmount: amount,
    originalCurrency: from,

    convertedAmount,
    convertedCurrency: to,

    exchangeRate: exchange.rate,
    exchangeRateDate: exchange.date,

    exchangeRateSnapshot: {
      base: exchange.base,
      quote: exchange.quote as "USD",
      rate: exchange.rate,
      date: exchange.date,
      source: exchange.source,
    },
  };
}
