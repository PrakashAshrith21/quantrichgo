// src/strategies/indicators.ts

/**
 * Exponential Moving Average (EMA)
 *
 * - prevEma null => seed with current price
 * - period must be >= 1
 * - price must be finite
 */
export function ema(prevEma: number | null, price: number, period: number) {
  const p = Number(period);
  const px = Number(price);

  if (!Number.isFinite(px)) {
    throw new Error("EMA_BAD_PRICE");
  }
  if (!Number.isFinite(p) || p < 1) {
    throw new Error("EMA_BAD_PERIOD");
  }

  const k = 2 / (p + 1);
  if (prevEma == null) return px; // seed first value

  const prev = Number(prevEma);
  if (!Number.isFinite(prev)) return px;

  return px * k + prev * (1 - k);
}
