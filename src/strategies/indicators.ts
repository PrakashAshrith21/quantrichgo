export function ema(prevEma: number | null, price: number, period: number) {
  const k = 2 / (period + 1);
  if (prevEma == null) return price; // seed first value
  return price * k + prevEma * (1 - k);
}
