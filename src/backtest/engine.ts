// src/backtest/engine.ts
import crypto from "crypto";
import {
  BacktestRequest,
  BacktestResult,
  BtCandle,
  BtTrade,
  BtTrip,
  BtPoint,
} from "./types";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number) {
  return Number(n.toFixed(2));
}

function relation(fast: number, slow: number): "ABOVE" | "BELOW" | "EQUAL" {
  if (fast > slow) return "ABOVE";
  if (fast < slow) return "BELOW";
  return "EQUAL";
}

/**
 * Costs model (v1):
 * - slippagePct and feesPct are applied per execution
 * - BUY fill is worse (higher), SELL fill is worse (lower)
 *
 * NOTE: This treats feesPct like a price impact (approx). Good enough for v1.
 * Later: model fees separately as currency cost.
 */
function applyCosts(
  price: number,
  side: "BUY" | "SELL",
  slippagePct: number,
  feesPct: number
) {
  const p = safeNum(price);
  const slip = p * slippagePct;
  const fee = p * feesPct;

  const filled = side === "BUY" ? p + slip + fee : Math.max(0, p - slip - fee);
  return filled;
}

/**
 * EMA warmup using SMA seed:
 * - collect first `period` closes
 * - set EMA = SMA(period)
 * - then standard EMA recursion
 */
function makeEmaSeeded(period: number) {
  const buf: number[] = [];
  let ema: number | null = null;

  return {
    next(price: number): number | null {
      const p = safeNum(price);
      if (!Number.isFinite(p) || p <= 0) return ema;

      if (ema == null) {
        buf.push(p);
        if (buf.length < period) return null;

        // seed EMA with SMA
        const sum = buf.reduce((a, b) => a + b, 0);
        ema = sum / period;
        return ema;
      }

      const k = 2 / (period + 1);
      ema = p * k + ema * (1 - k);
      return ema;
    },
  };
}

export function runBacktest(req: BacktestRequest): BacktestResult {
  const s = req?.strategy as any;
  const candles = Array.isArray(req?.candles) ? req.candles.slice() : [];

  const feesPct = safeNum((req as any)?.feesPct);
  const slippagePct = safeNum((req as any)?.slippagePct);

  // --- Validation (fail-fast) ---
  if (!s?.instrumentToken) throw new Error("BT_BAD_STRATEGY: instrumentToken missing");

  const qty = safeNum(s.qty);
  const fast = safeNum(s.fast);
  const slow = safeNum(s.slow);

  if (qty <= 0) throw new Error("BT_BAD_STRATEGY: qty must be > 0");
  if (fast <= 0 || slow <= 0) throw new Error("BT_BAD_STRATEGY: fast/slow must be > 0");
  if (fast >= slow) throw new Error("BT_BAD_STRATEGY: fast must be < slow");

  if (!Number.isFinite(feesPct) || feesPct < 0) throw new Error("BT_BAD_FEES: feesPct must be >= 0");
  if (!Number.isFinite(slippagePct) || slippagePct < 0)
    throw new Error("BT_BAD_SLIPPAGE: slippagePct must be >= 0");

  // need at least `slow` candles to seed slow EMA + a few more to cross
  if (candles.length < slow + 2) throw new Error("BT_NOT_ENOUGH_CANDLES");

  // sort by time (deterministic)
  candles.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());

  // EMA calculators with SMA seed
  const fastEma = makeEmaSeeded(fast);
  const slowEma = makeEmaSeeded(slow);

  let lastRel: "ABOVE" | "BELOW" | "EQUAL" | null = null;

  let inPosition = false;
  let entryPrice = 0;
  let entryTs = "";

  const trades: BtTrade[] = [];
  const trips: BtTrip[] = [];

  let equity = 0;
  let peak = 0;
  let maxDdAbs = 0;

  const curve: BtPoint[] = [];

  for (const raw of candles) {
    const c = raw as BtCandle;
    const close = safeNum(c.close);
    if (!Number.isFinite(close) || close <= 0) continue;

    const nextFast = fastEma.next(close);
    const nextSlow = slowEma.next(close);

    // warmup: wait until BOTH EMAs are seeded
    if (nextFast == null || nextSlow == null) continue;

    const nextRel = relation(nextFast, nextSlow);

    // seed lastRel once we have a valid relation
    if (lastRel == null) {
      lastRel = nextRel;
      continue;
    }

    const crossUp = lastRel === "BELOW" && nextRel === "ABOVE";
    const crossDownOrNotAbove = nextRel !== "ABOVE";

    // BUY
    if (!inPosition && crossUp) {
      const filled = applyCosts(close, "BUY", slippagePct, feesPct);

      inPosition = true;
      entryPrice = filled;
      entryTs = c.ts;

      trades.push({
        id: "bt_" + crypto.randomBytes(6).toString("hex"),
        ts: c.ts,
        side: "BUY",
        qty,
        price: round2(filled),
        reason: "EMA_CROSS_UP",
        meta: { close, fast: round2(nextFast), slow: round2(nextSlow), rel: nextRel },
      });
    }

    // SELL (exit)
    if (inPosition && crossDownOrNotAbove) {
      const filled = applyCosts(close, "SELL", slippagePct, feesPct);

      inPosition = false;

      const pnl = round2((filled - entryPrice) * qty);
      equity = round2(equity + pnl);

      peak = Math.max(peak, equity);
      const dd = round2(equity - peak);
      maxDdAbs = Math.max(maxDdAbs, Math.abs(dd));

      trades.push({
        id: "bt_" + crypto.randomBytes(6).toString("hex"),
        ts: c.ts,
        side: "SELL",
        qty,
        price: round2(filled),
        reason: "EMA_CROSS_DOWN",
        meta: { close, fast: round2(nextFast), slow: round2(nextSlow), rel: nextRel, pnl },
      });

      trips.push({
        entryTs,
        exitTs: c.ts,
        qty,
        entryPrice: round2(entryPrice),
        exitPrice: round2(filled),
        pnl,
      });

      curve.push({
        ts: c.ts,
        equity,
        peak: round2(peak),
        drawdown: dd,
      });

      entryPrice = 0;
      entryTs = "";
    }

    lastRel = nextRel;
  }

  // metrics
  const wins = trips.filter((t) => t.pnl > 0).length;
  const losses = trips.filter((t) => t.pnl < 0).length;
  const tradesClosed = trips.length;
  const winRate = tradesClosed ? round2((wins / tradesClosed) * 100) : 0;

  const realizedPnl = curve.length ? curve[curve.length - 1].equity : 0;

  return {
    strategy: s,
    summary: {
      trades: tradesClosed,
      wins,
      losses,
      winRate,
      realizedPnl: round2(realizedPnl),
      maxDrawdown: round2(maxDdAbs),
    },
    trades,
    trips,
    curve,
  };
}
