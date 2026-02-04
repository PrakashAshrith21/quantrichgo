import { Strategy } from "./types";
import { isLiveAllowed } from "./liveGate";
import { paperBuy, paperSell } from "../paper/paperStore";
import { submitLiveOrderFromStrategy } from "../trading/submitLiveOrderFromStrategy";
import { riskCheckBeforeTrade } from "../risk/riskManager";

// ✅ kill-switch store (from B9)
import { isGlobalKilled, isStrategyKilled } from "../risk/riskStore";

export async function executeTrade(args: {
  strategy: Strategy;
  side: "BUY" | "SELL";
  price: number;
  reason?: string;
  meta?: any;
}) {
  const { strategy: s, side, price, reason, meta } = args;

  // ---------------- BASIC INPUT GUARDS ----------------
  const qty = Number(s.qty);
  const px = Number(price);

  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: "BAD_QTY", details: { qty } };
  }
  if (!Number.isFinite(px) || px <= 0) {
    return { ok: false, error: "BAD_PRICE", details: { price } };
  }

  // ---------------- KILL SWITCH (B9) ----------------
  // ✅ IMPORTANT: Kill switch should block NEW entries (BUY),
  // but still allow exits (SELL) so user can reduce risk.
  if (side === "BUY") {
    if (isGlobalKilled()) {
      return { ok: false, error: "KILLED_GLOBAL" };
    }
    if (isStrategyKilled(s.id)) {
      return { ok: false, error: "KILLED_STRATEGY", details: { strategyId: s.id } };
    }
  }

  // ---------------- RISK GATE (B10) ----------------
  // ✅ Apply risk checks for BUY only (never block SELL exits)
  if (side === "BUY") {
    const risk = riskCheckBeforeTrade({
      strategyId: s.id,
      instrumentToken: s.instrumentToken,
      side,
      qty,
      price: px,
    });

    if (!risk.passed) {
      return {
        ok: false,
        error: "RISK_REJECTED",
        details: {
          reasons: risk.reasons,
          warnings: risk.warnings,
        },
      };
    }
  }

  // ---------------- PAPER ----------------
  if (s.executionMode !== "LIVE") {
    if (side === "BUY") {
      paperBuy(s.id, s.instrumentToken, qty, px, reason, meta);
    } else {
      paperSell(s.id, s.instrumentToken, qty, px, reason, meta);
    }

    return { mode: "PAPER" as const, ok: true };
  }

  // ---------------- LIVE ----------------
  if (!isLiveAllowed()) {
    return { mode: "LIVE" as const, ok: false, error: "LIVE_DISABLED_BY_ENV" };
  }

  const res = await submitLiveOrderFromStrategy({
    broker: "UPSTOX",
    instrumentToken: s.instrumentToken,
    side,
    qty,
    price: px,
    strategyId: s.id, // optional passthrough (nice for linking)
  });

  return { mode: "LIVE" as const, ok: true, result: res };
}
