// src/paper/paperStore.ts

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

  // ✅ journaling fields (optional, backward compatible)
  reason?: string;
  meta?: Record<string, any>;
};

export type PaperPosition = {
  strategyId: string;
  instrumentToken: string;
  qty: number; // net qty (long-only v1)
  avgPrice: number; // avg entry price (long-only)
  lastPrice?: number; // last mark
  unrealizedPnl?: number;
};

const TRADES: PaperTrade[] = [];
const POSITIONS = new Map<string, PaperPosition>(); // key strategyId|instrument
const LAST_PRICE = new Map<string, number>(); // instrumentToken -> price

function key(strategyId: string, instrumentToken: string) {
  return `${strategyId}|${instrumentToken}`;
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number) {
  return Number(n.toFixed(2));
}

// ✅ init from disk on startup
export function initPaperStore() {
  const trades = paperFileStore.loadTrades<PaperTrade>();
  const positions = paperFileStore.loadPositions<PaperPosition>();
  const prices = paperFileStore.loadPrices<number>();

  TRADES.length = 0;
  if (Array.isArray(trades)) TRADES.push(...trades);

  POSITIONS.clear();
  if (Array.isArray(positions)) {
    for (const p of positions) {
      if (!p?.strategyId || !p?.instrumentToken) continue;
      POSITIONS.set(key(p.strategyId, p.instrumentToken), p);
    }
  }

  LAST_PRICE.clear();
  if (prices && typeof prices === "object") {
    for (const k of Object.keys(prices as any)) {
      const n = Number((prices as any)[k]);
      if (Number.isFinite(n)) LAST_PRICE.set(k, n);
    }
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
  const px = safeNum(price);
  if (!instrumentToken || !Number.isFinite(px) || px <= 0) return;

  LAST_PRICE.set(instrumentToken, px);
  persistPrices();

  // update unrealized pnl for all positions on that instrument
  for (const p of POSITIONS.values()) {
    if (p.instrumentToken !== instrumentToken) continue;
    p.lastPrice = px;
    p.unrealizedPnl = round2((px - safeNum(p.avgPrice)) * safeNum(p.qty));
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
  const q = Math.max(0, Math.floor(safeNum(qty)));
  const px = safeNum(price);

  if (!strategyId || !instrumentToken) return;
  if (q <= 0 || !Number.isFinite(px) || px <= 0) return;

  const t: PaperTrade = {
    id: "pt_" + crypto.randomBytes(7).toString("hex"),
    strategyId,
    instrumentToken,
    side: "BUY",
    qty: q,
    price: px,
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
      qty: q,
      avgPrice: px,
      lastPrice: LAST_PRICE.get(instrumentToken),
      unrealizedPnl: 0,
    });
  } else {
    // long-only: weighted average
    const oldQty = safeNum(existing.qty);
    const newQty = oldQty + q;

    const newAvg =
      newQty > 0 ? (safeNum(existing.avgPrice) * oldQty + px * q) / newQty : px;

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
  const q = Math.max(0, Math.floor(safeNum(qty)));
  const px = safeNum(price);

  if (!strategyId || !instrumentToken) return;
  if (q <= 0 || !Number.isFinite(px) || px <= 0) return;

  const k = key(strategyId, instrumentToken);
  const existing = POSITIONS.get(k);

  // if no position, still record trade for audit? (v1: NO)
  if (!existing) return;

  const sellQty = Math.min(safeNum(existing.qty), q);

  const t: PaperTrade = {
    id: "pt_" + crypto.randomBytes(7).toString("hex"),
    strategyId,
    instrumentToken,
    side: "SELL",
    qty: sellQty,
    price: px,
    ts: new Date().toISOString(),
    reason,
    meta,
  };

  TRADES.push(t);
  persistTrades();

  existing.qty = Math.max(0, safeNum(existing.qty) - sellQty);

  if (existing.qty === 0) {
    POSITIONS.delete(k);
  }

  persistPositions();
}

export function getPaperPosition(strategyId: string, instrumentToken: string) {
  const k = key(strategyId, instrumentToken);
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
  return TRADES.slice();
}

// Return all positions (flat list)
export function getPaperPositions() {
  return Array.from(POSITIONS.values());
}
