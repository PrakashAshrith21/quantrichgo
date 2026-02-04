import crypto from "crypto";
import { paperFileStore } from "../storage/paperStoreFile";

export type PaperTrade = {
  id: string;
  strategyId: string;
  instrumentToken: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  ts: string;

  // ✅ v2 journaling fields (optional, backward compatible)
  reason?: string;
  meta?: Record<string, any>;
};

export type PaperPosition = {
  strategyId: string;
  instrumentToken: string;
  qty: number;         // net qty
  avgPrice: number;    // average entry price (for long only v1)
  lastPrice?: number;  // last mark
  unrealizedPnl?: number;
};

const TRADES: PaperTrade[] = [];
const POSITIONS = new Map<string, PaperPosition>(); // key strategyId|instrument
const LAST_PRICE = new Map<string, number>(); // instrumentToken -> price

function key(strategyId: string, instrumentToken: string) {
  return `${strategyId}|${instrumentToken}`;
}

// ✅ init from disk on startup
export function initPaperStore() {
  const trades = paperFileStore.loadTrades<PaperTrade>();
  const positions = paperFileStore.loadPositions<PaperPosition>();
  const prices = paperFileStore.loadPrices<number>();

  TRADES.length = 0;
  TRADES.push(...trades);

  POSITIONS.clear();
  for (const p of positions) {
    POSITIONS.set(key(p.strategyId, p.instrumentToken), p);
  }

  LAST_PRICE.clear();
  for (const k of Object.keys(prices)) {
    const n = Number((prices as any)[k]);
    if (Number.isFinite(n)) LAST_PRICE.set(k, n);
  }
}

// ✅ persist helpers
function persistTrades() {
  paperFileStore.saveTrades(TRADES);
}

function persistPositions() {
  paperFileStore.savePositions(Array.from(POSITIONS.values()));
}

function persistPrices() {
  const obj: Record<string, number> = {};
  for (const [k, v] of LAST_PRICE.entries()) obj[k] = v;
  paperFileStore.savePrices(obj);
}

export function listPaperTrades() {
  return TRADES.slice().reverse(); // newest first
}

export function listPaperPositions() {
  return Array.from(POSITIONS.values());
}

export function upsertLastPrice(instrumentToken: string, price: number) {
  if (!Number.isFinite(price)) return;
  LAST_PRICE.set(instrumentToken, price);
  persistPrices();

  // update unrealized pnl for all positions on that instrument
  for (const p of POSITIONS.values()) {
    if (p.instrumentToken !== instrumentToken) continue;
    p.lastPrice = price;
    p.unrealizedPnl = Number(((price - p.avgPrice) * p.qty).toFixed(2));
  }
  persistPositions();
}

// ✅ paper BUY with optional journaling fields
export function paperBuy(
  strategyId: string,
  instrumentToken: string,
  qty: number,
  price: number,
  reason?: string,
  meta?: Record<string, any>
) {
  const t: PaperTrade = {
    id: "pt_" + crypto.randomBytes(7).toString("hex"),
    strategyId,
    instrumentToken,
    side: "BUY",
    qty,
    price,
    ts: new Date().toISOString(),
    reason,
    meta,
  };

  TRADES.push(t);
  persistTrades();

  const k = key(strategyId, instrumentToken);
  const existing = POSITIONS.get(k);

  if (!existing) {
    POSITIONS.set(k, {
      strategyId,
      instrumentToken,
      qty,
      avgPrice: price,
      lastPrice: LAST_PRICE.get(instrumentToken),
      unrealizedPnl: 0,
    });
  } else {
    // long-only v1: average up
    const newQty = existing.qty + qty;
    const newAvg = ((existing.avgPrice * existing.qty) + (price * qty)) / newQty;
    existing.qty = newQty;
    existing.avgPrice = Number(newAvg.toFixed(4));
  }

  persistPositions();
}

// ✅ paper SELL with optional journaling fields
export function paperSell(
  strategyId: string,
  instrumentToken: string,
  qty: number,
  price: number,
  reason?: string,
  meta?: Record<string, any>
) {
  const t: PaperTrade = {
    id: "pt_" + crypto.randomBytes(7).toString("hex"),
    strategyId,
    instrumentToken,
    side: "SELL",
    qty,
    price,
    ts: new Date().toISOString(),
    reason,
    meta,
  };

  TRADES.push(t);
  persistTrades();

  const k = key(strategyId, instrumentToken);
  const existing = POSITIONS.get(k);
  if (!existing) return;

  existing.qty = Math.max(0, existing.qty - qty);

  if (existing.qty === 0) {
    POSITIONS.delete(k);
  }

  persistPositions();
}

export function getPaperPosition(strategyId: string, instrumentToken: string) {
  const k = `${strategyId}|${instrumentToken}`;
  return POSITIONS.get(k) ?? null;
}
export function getPaperTradeById(id: string) {
  return TRADES.find((t) => t.id === id) ?? null;
}
// ------------------------------
// B3 exports for performance.ts
// ------------------------------

// Return all trades (flat list)
export function getPaperTrades() {
  return Array.from(TRADES.values()).flat();
}

// Return all positions (flat list)
export function getPaperPositions() {
  return Array.from(POSITIONS.values());
}
