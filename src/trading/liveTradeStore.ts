// src/trading/liveTradeStore.ts

import fs from "fs";
import path from "path";
import { onRealizedPnl } from "../risk/strategyDrawdownBreaker";

export type LiveTrade = {
  mode: "LIVE";
  strategyId: string;
  instrumentToken: string;

  entryTs: string;
  exitTs: string;

  entryPrice: number;
  exitPrice: number;

  qty: number;
  pnl: number; // realized
};

const LIVE_TRADES: LiveTrade[] = [];

function filePath() {
  const p = process.env.LIVE_TRADES_FILE || "data/live_trades.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

function ensureDir(fp: string) {
  fs.mkdirSync(path.dirname(fp), { recursive: true });
}

function atomicWrite(fp: string, obj: any) {
  ensureDir(fp);
  const tmp = fp + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
  fs.renameSync(tmp, fp);
}

function safeReadJson(fp: string): any {
  try {
    if (!fs.existsSync(fp)) return null;
    const raw = fs.readFileSync(fp, "utf8");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function initLiveTradeStore() {
  const fp = filePath();
  const parsed = safeReadJson(fp);
  if (Array.isArray(parsed)) {
    LIVE_TRADES.length = 0;
    for (const t of parsed) {
      if (t && t.mode === "LIVE") LIVE_TRADES.push(t as LiveTrade);
    }
  }
}

function persist() {
  atomicWrite(filePath(), LIVE_TRADES);
}

export function recordLiveTrade(t: LiveTrade) {
  LIVE_TRADES.push(t);
  persist();

  // ✅ Feed realized pnl into per-strategy drawdown breaker
  // This will auto-kill only that strategy if it crosses max loss.
  try {
    onRealizedPnl({
      strategyId: t.strategyId,
      pnl: t.pnl,
      ts: t.exitTs,
    });
  } catch {
    // never break execution because breaker failed
  }
}

export function listLiveTrades(): LiveTrade[] {
  return [...LIVE_TRADES];
}
