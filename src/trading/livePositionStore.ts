// src/trading/livePositionStore.ts

import { recordLiveTrade } from "./liveTradeStore";

export type LivePosition = {
  strategyId: string; // "BROKER" for reconciled positions
  instrumentToken: string;
  qty: number;
  avgPrice: number;
  entryTs?: string;
};

const POS = new Map<string, LivePosition>();

function key(strategyId: string, instrumentToken: string) {
  return `${strategyId}::${instrumentToken}`;
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

// ✅ Read APIs
// Return copies (prevents accidental mutation of internal state)
export function listLivePositions(): LivePosition[] {
  return Array.from(POS.values()).map((p) => ({ ...p }));
}

export function getLivePosition(
  strategyId: string,
  instrumentToken: string
): LivePosition | undefined {
  const p = POS.get(key(strategyId, instrumentToken));
  return p ? { ...p } : undefined;
}

// Keep old name (used by other modules)
export function clearLivePositions() {
  POS.clear();
}

/**
 * ✅ Used by startup reconciliation.
 * Overwrites ALL in-memory positions with the broker snapshot.
 */
export function setLivePositionsFromBrokerSnapshot(args: {
  strategyId?: string; // default "BROKER"
  positions: Array<{
    instrumentToken: string;
    qty: number;
    avgPrice: number;
    entryTs?: string;
  }>;
}) {
  const strategyId = args.strategyId ?? "BROKER";

  // wipe all old positions for strategyId
  for (const k of Array.from(POS.keys())) {
    if (k.startsWith(strategyId + "::")) POS.delete(k);
  }

  for (const p of args.positions) {
    const instrumentToken = String(p.instrumentToken ?? "");
    const qty = safeNum(p.qty);
    const avgPrice = safeNum(p.avgPrice);

    if (!instrumentToken) continue;
    if (!Number.isFinite(qty) || qty === 0) continue;

    POS.set(key(strategyId, instrumentToken), {
      strategyId,
      instrumentToken,
      qty,
      avgPrice: Number.isFinite(avgPrice) ? avgPrice : 0,
      entryTs: p.entryTs,
    });
  }
}

/**
 * ✅ Flatten helper: remove a single position key (used after full exit if desired).
 * Not required for correctness; safe utility.
 */
export function deleteLivePosition(strategyId: string, instrumentToken: string) {
  POS.delete(key(strategyId, instrumentToken));
}

/**
 * Apply a broker fill to in-memory positions and record realized trade on SELL.
 * This is called from statusSyncWorker.
 */
export function applyLiveFill(args: {
  strategyId: string;
  instrumentToken: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  ts?: string;
}) {
  const ts = args.ts ?? new Date().toISOString();
  const k = key(args.strategyId, args.instrumentToken);

  const p =
    POS.get(k) ?? {
      strategyId: args.strategyId,
      instrumentToken: args.instrumentToken,
      qty: 0,
      avgPrice: 0,
    };

  const qty = safeNum(args.qty);
  const price = safeNum(args.price);

  if (args.side === "BUY") {
    const newQty = p.qty + qty;
    p.avgPrice = newQty > 0 ? (p.avgPrice * p.qty + price * qty) / newQty : 0;
    p.qty = newQty;
    if (!p.entryTs) p.entryTs = ts;
    POS.set(k, p);
    return;
  }

  // SELL → close
  if (p.qty <= 0) return;

  const closeQty = Math.min(p.qty, qty);
  const pnl = (price - p.avgPrice) * closeQty;

  recordLiveTrade({
    mode: "LIVE",
    strategyId: args.strategyId,
    instrumentToken: args.instrumentToken,
    entryTs: p.entryTs ?? ts,
    exitTs: ts,
    entryPrice: p.avgPrice,
    exitPrice: price,
    qty: closeQty,
    pnl,
  });

  p.qty -= closeQty;

  if (p.qty <= 0) {
    p.qty = 0;
    p.avgPrice = 0;
    p.entryTs = undefined;
  }

  POS.set(k, p);
}
