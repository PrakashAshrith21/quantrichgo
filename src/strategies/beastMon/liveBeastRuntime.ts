// src/strategies/beastMon/liveBeastRuntime.ts
import { scanBeastMon } from "./beastEngine";
import { submitLiveOrderFromStrategy } from "../../trading/submitLiveOrderFromStrategy";

type Candle = {
  ts: string; // ISO
  open: number;
  high: number;
  low: number;
  close: number;
};

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function istBucketKey(d: Date, minutes: number): string {
  // bucket using IST clock (not UTC)
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .formatToParts(d)
    .reduce((acc: any, p) => {
      if (p.type !== "literal") acc[p.type] = p.value;
      return acc;
    }, {});

  const yy = parts.year;
  const mm = parts.month;
  const dd = parts.day;
  const hh = parts.hour;

  const min = Number(parts.minute);
  const floored = Math.floor(min / minutes) * minutes;
  const mi = String(floored).padStart(2, "0");

  return `${yy}-${mm}-${dd} ${hh}:${mi}`;
}

class CandleAggregator {
  private bucketKey: string | null = null;
  private cur: Candle | null = null;

  constructor(private minutes: number) {}

  pushTick(tsIso: string, ltp: number): Candle | null {
    const price = safeNum(ltp);
    if (!(price > 0)) return null;

    const d = new Date(tsIso);
    const k = istBucketKey(d, this.minutes);

    // first tick
    if (!this.bucketKey) {
      this.bucketKey = k;
      this.cur = { ts: tsIso, open: price, high: price, low: price, close: price };
      return null;
    }

    // same bucket -> update OHLC
    if (k === this.bucketKey) {
      if (!this.cur) {
        this.cur = { ts: tsIso, open: price, high: price, low: price, close: price };
      } else {
        this.cur.high = Math.max(this.cur.high, price);
        this.cur.low = Math.min(this.cur.low, price);
        this.cur.close = price;
        this.cur.ts = tsIso;
      }
      return null;
    }

    // bucket changed -> finalize previous candle, start new
    const finished = this.cur;
    this.bucketKey = k;
    this.cur = { ts: tsIso, open: price, high: price, low: price, close: price };
    return finished;
  }
}

class EMA {
  private ema: number | null = null;
  private alpha: number;

  constructor(private period: number) {
    this.alpha = 2 / (period + 1);
  }

  next(close: number): number {
    const c = safeNum(close);
    if (this.ema == null) {
      this.ema = c;
      return c;
    }
    this.ema = this.alpha * c + (1 - this.alpha) * this.ema;
    return this.ema;
  }

  value(): number | null {
    return this.ema;
  }
}

// Wilder ATR + SuperTrend
class SuperTrend {
  private atr: number | null = null;
  private prevClose: number | null = null;

  private finalUpper: number | null = null;
  private finalLower: number | null = null;
  private superTrend: number | null = null;
  private trend: "UP" | "DOWN" = "UP";

  private initTRs: number[] = [];

  constructor(private period: number, private mult: number) {}

  private tr(c: Candle): number {
    if (this.prevClose == null) return c.high - c.low;
    return Math.max(
      c.high - c.low,
      Math.abs(c.high - this.prevClose),
      Math.abs(c.low - this.prevClose)
    );
  }

  next(c: Candle): number {
    const tr = this.tr(c);

    // ATR init using SMA of first N TRs
    if (this.atr == null) {
      this.initTRs.push(tr);
      if (this.initTRs.length < this.period) {
        this.prevClose = c.close;
        // not enough history -> return midline as placeholder
        return (c.high + c.low) / 2;
      }
      const sma = this.initTRs.reduce((a, b) => a + b, 0) / this.initTRs.length;
      this.atr = sma;
    } else {
      // Wilder smoothing
      this.atr = (this.atr * (this.period - 1) + tr) / this.period;
    }

    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + this.mult * this.atr;
    const basicLower = hl2 - this.mult * this.atr;

    // final bands
    if (this.finalUpper == null || this.finalLower == null || this.prevClose == null) {
      this.finalUpper = basicUpper;
      this.finalLower = basicLower;
    } else {
      this.finalUpper =
        basicUpper < this.finalUpper || this.prevClose > this.finalUpper
          ? basicUpper
          : this.finalUpper;

      this.finalLower =
        basicLower > this.finalLower || this.prevClose < this.finalLower
          ? basicLower
          : this.finalLower;
    }

    // trend + supertrend
    if (this.superTrend == null) {
      this.trend = c.close >= hl2 ? "UP" : "DOWN";
      this.superTrend = this.trend === "UP" ? this.finalLower : this.finalUpper;
    } else {
      if (this.superTrend === this.finalUpper && c.close > this.finalUpper) {
        this.trend = "UP";
      } else if (this.superTrend === this.finalLower && c.close < this.finalLower) {
        this.trend = "DOWN";
      }
      this.superTrend = this.trend === "UP" ? this.finalLower : this.finalUpper;
    }

    this.prevClose = c.close;
    return this.superTrend!;
  }
}

type BeastRuntimeState = {
  agg: CandleAggregator;
  ema: EMA;
  st: SuperTrend;
};

const STATE = new Map<string, BeastRuntimeState>();

function getState(spotInstrumentToken: string) {
  if (!STATE.has(spotInstrumentToken)) {
    const minutes = Math.max(1, safeNum(process.env.BEAST_CANDLE_MINUTES ?? 3) || 3);
    const emaP = Math.max(2, safeNum(process.env.BEAST_EMA_PERIOD ?? 30) || 30);
    const stP = Math.max(2, safeNum(process.env.BEAST_SUPERTREND_PERIOD ?? 10) || 10);
    const stM = safeNum(process.env.BEAST_SUPERTREND_MULT ?? 1.6) || 1.6;

    STATE.set(spotInstrumentToken, {
      agg: new CandleAggregator(minutes),
      ema: new EMA(emaP),
      st: new SuperTrend(stP, stM),
    });
  }
  return STATE.get(spotInstrumentToken)!;
}

/**
 * Call this on EVERY LTP tick for the SENSEX spot instrument.
 * It forms 3-min candles, computes EMA + SuperTrend, then calls Beast scan.
 * If scan returns ENTRY -> submitLiveOrderFromStrategy (kill switch + circuit breaker + risk + executor).
 */
export async function onBeastSpotTick(args: {
  spotInstrumentToken: string;
  ltp: number;
  tsIso: string;
}) {
  if (process.env.BEAST_RUNNER_ENABLED !== "true") return;

  const st = getState(args.spotInstrumentToken);
  const candle = st.agg.pushTick(args.tsIso, args.ltp);
  if (!candle) return;

  const ema30 = st.ema.next(candle.close);
  const superTrend = st.st.next(candle);

  const decision = await scanBeastMon({
    now: candle.ts,
    close: candle.close,
    superTrend,
    ema30,
  });

  if (decision.action !== "ENTRY") return;

  const strategyId = String(process.env.BEAST_STRATEGY_ID || "beast_mon");

  // ✅ Multi-broker ready: pass broker code
  await submitLiveOrderFromStrategy({
    broker: "UPSTOX",
    strategyId,
    side: decision.order.side,
    qty: decision.order.qty,
    instrumentToken: decision.selected.instrumentKey,
    product: "I",
    orderType: "MARKET",
    tag: `beast_${Date.now()}`,
  });
}
